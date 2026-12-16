import {
  type AutoReconnectingWebsocket,
  tryParseJson,
} from "@wandelbots/nova-js"
import {
  type ExecuteTrajectoryResponse,
  type InitializeMovementRequest,
  JointTypeEnum,
  type MotionCommand,
  type PauseMovementRequest,
  type PlanTrajectoryResponse,
  type Pose,
  type StartMovementRequest,
} from "@wandelbots/nova-js/v2"
import {
  type IReactionDisposer,
  makeAutoObservable,
  reaction,
  runInAction,
  when,
} from "mobx"
import type { RobotJogging } from "./robotSession/RobotJogging"
import type { ConnectionLogger } from "./connectionLogger"
import {
  transformPoseToCoordinateSystem,
  transformPoseToTcp,
} from "./PoseTransformer"
import { type RobotPose, trajectoryTargetOf } from "./robotSession/robotPose"
import type { RobotNotMoveableReason } from "./robotSession/RobotSafety"

// Ported from RobotPad (src/util/TrajectoryExecutionStore.ts)

/** Where {@link TrajectoryExecutionStore.planTrajectory} moves the robot to */
export type TrajectoryTarget =
  | {
      type: "cartesian"
      /** The pose of the TCP `tcpId`, in the coordinate system `coordinateSystemId` */
      pose: Pose
      /**
       * A coordinate system of the jogging store's `coordSystems`, also one
       * that refers to another. Defaults to world.
       */
      coordinateSystemId?: string
      /**
       * The TCP that the pose is of, also one that is not selected. Defaults
       * to the jogging store's selected TCP.
       */
      tcpId?: string
    }
  | {
      type: "joint"
      /** The position of each joint (rad, or mm for a prismatic joint) */
      joints: number[]
    }

/** A pose's position or orientation; one that is left out is all zeros */
const three = (values: readonly number[] | undefined) => values ?? [0, 0, 0]

const sameNumbers = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

/** Without a TCP, a pose is the one of the flange */
const FLANGE_OFFSET = { position: [0, 0, 0], orientation: [0, 0, 0] }

/**
 * Whether two targets are the same place: the same numbers, of the same TCP
 * and in the same coordinate system
 */
function sameTarget(a: TrajectoryTarget, b: TrajectoryTarget): boolean {
  if (a.type === "joint") {
    return b.type === "joint" && sameNumbers(a.joints, b.joints)
  }
  if (b.type === "joint") return false
  return (
    (a.coordinateSystemId || "world") === (b.coordinateSystemId || "world") &&
    (a.tcpId || "") === (b.tcpId || "") &&
    sameNumbers(three(a.pose.position), three(b.pose.position)) &&
    sameNumbers(three(a.pose.orientation), three(b.pose.orientation))
  )
}

/** A target with numbers of its own, which a change of the original leaves alone */
function copyOfTarget(target: TrajectoryTarget): TrajectoryTarget {
  if (target.type === "joint") {
    return { type: "joint", joints: [...target.joints] }
  }
  return {
    type: "cartesian",
    pose: {
      position: [...three(target.pose.position)],
      orientation: [...three(target.pose.orientation)],
    },
    coordinateSystemId: target.coordinateSystemId,
    tcpId: target.tcpId,
  }
}

/**
 * Outcome of a planTrajectory call. Planner rejections (unreachable pose,
 * singularity, joint limit, ...) are an expected user-facing result rather
 * than an exception, so they are returned as a value carrying the backend's
 * error_feedback_name (e.g. "FeedbackOutOfWorkspace") for the caller to
 * translate into a friendly message, see `planErrorTranslationKey`.
 */
export type PlanTrajectoryResult =
  | { ok: true }
  | { ok: false; errorFeedbackName: string }

/** The first and the last joint positions of the planned trajectory */
export type PlannedTrajectory = {
  startJoints: number[]
  endJoints: number[]
}

/**
 * - "idle": no trajectory
 * - "planning": a trajectory is planned or waits for NOVA to accept it
 * - "planned": NOVA accepted the trajectory, `hold` or `start` moves the robot
 * - "moving": the robot moves along the trajectory
 * - "stopping": the robot decelerates after a pause
 */
export type TrajectoryState =
  | "idle"
  | "planning"
  | "planned"
  | "moving"
  | "stopping"

/** See {@link TrajectoryExecutionStore} */
export type TrajectoryExecutionStoreOptions = {
  /**
   * The jogging store of the motion group: its jogger's connection, the
   * selected TCP, the coordinate systems and the velocities
   */
  joggingStore: RobotJogging

  /**
   * Whether the app locks the robot. `planTrajectory`, `start` and `hold`
   * refuse then. Defaults to never locked.
   */
  isLocked?: () => boolean

  /**
   * Why the robot may not move now, or null when it may. `planTrajectory`,
   * `start` and `hold` refuse while there is a reason: NOVA switches a
   * controller to control mode by itself for a movement request, the
   * trajectory as its start, and holds it there while it holds the
   * trajectory. Defaults to a robot that may always move; a robot session
   * gives the reason that its jogging follows.
   */
  notMoveableReason?: () => RobotNotMoveableReason | null

  /**
   * Called before each plan: ends every other motion of the app that holds
   * the controller's execution session. Defaults to ending continuous jogging
   * and putting the jogger into its "trajectory" mode.
   */
  ensureMovementOwnership?: () => Promise<void>

  /** Where the store logs. Defaults to the console. */
  logger?: ConnectionLogger
}

/**
 * Moves the robot to a target ("Move to"): plans a trajectory to it, keeps it
 * initialized on an execution websocket of the controller, and starts and
 * pauses the motion along it. Without a UI: an app shows `trajectoryState`,
 * `plannedTrajectory` and `lastError` and calls the actions. For a button
 * that moves the robot while it is held, these are `hold` and `release`:
 * they see to it that the robot stops after a release, whatever the order
 * of NOVA's messages.
 *
 * A planned trajectory holds the controller's execution session, also after
 * the robot arrived, until `stopAndReset`. So an app calls that before
 * jogging again (e.g. from the jogging store's `onBeforeActivate`).
 */
export class TrajectoryExecutionStore {
  /** The trajectory that `hold` and `start` move along, from the last plan */
  plannedTrajectory: PlannedTrajectory | null = null
  /** See {@link TrajectoryState} */
  trajectoryState: TrajectoryState = "idle"
  /** The message of the last motion error. `clearError` removes it. */
  lastError: string | null = null

  private socket: AutoReconnectingWebsocket
  /**
   * NOVA got a trajectory on the execution websocket and the websocket is
   * still open: it may hold the trajectory, whatever became of the plan here
   */
  private armed = false
  /**
   * What the planned trajectory was planned for: where it goes, as
   * `planTrajectory` got it, and its velocity limit
   */
  private plannedFor: { target: TrajectoryTarget; velocity: number } | null =
    null
  /**
   * What NOVA was asked to do on the execution websocket, whatever became of
   * the plan here: a start is on its way ("starting"), NOVA confirmed it
   * ("running"), a pause followed ("pausing"), or nothing moves (null)
   */
  private motion: "starting" | "running" | "pausing" | null = null
  /** The hold ended while "starting": pause once NOVA confirms the start */
  private releaseOnStart = false
  /** Set by `dispose`: no execution websocket opens any more */
  private disposed = false
  private readonly disposers: IReactionDisposer[] = []
  private readonly logger: ConnectionLogger

  /** @internal The session makes it, see RobotSession */
  constructor(private readonly options: TrajectoryExecutionStoreOptions) {
    this.logger = options.logger ?? console
    makeAutoObservable<this, "socket" | "disposers" | "logger" | "options">(
      this,
      {
        socket: false,
        disposers: false,
        logger: false,
        options: false,
      },
      { autoBind: true },
    )
    this.socket = this.openSocket()

    this.disposers.push(
      reaction(
        () => this.executionState,
        (executionState) => {
          if (executionState === "END_OF_TRAJECTORY") {
            // The robot stands at the end: there is no move to pause
            this.motion = null
            this.reset()
          }
        },
      ),
    )
  }

  private get joggingStore() {
    return this.options.joggingStore
  }

  private get jogger() {
    return this.options.joggingStore.jogger
  }

  private get motionStream() {
    return this.options.joggingStore.jogger.motionStream
  }

  /**
   * Whether NOVA may still hold a trajectory of this store, and with it the
   * controller's execution session, which blocks jogging and keeps the
   * controller in control mode: from a plan that NOVA got until
   * `stopAndReset`. Also after `reset`, after the robot arrived and after a
   * failed move, which only drop the plan here.
   */
  get holdsExecutionSession() {
    return this.armed
  }

  /**
   * Whether the planned trajectory was planned with another velocity than
   * the jogging store has now: the velocity is part of the trajectory, and
   * the store's slider stays live. `hold` does not start such a trajectory;
   * plan the target again to move at the velocity that shows.
   */
  get isPlanOutdated() {
    return (
      this.plannedFor !== null &&
      // Not `!==`: a velocity that is no number would be outdated for ever
      !Object.is(
        this.plannedFor.velocity,
        this.velocityFor(this.plannedFor.target),
      )
    )
  }

  /**
   * The target, or the one of a pose of this motion group, with its TCP: the
   * selected one when it names none. Null for another motion group's pose.
   */
  private targetOf(to: TrajectoryTarget | RobotPose): TrajectoryTarget | null {
    let target: TrajectoryTarget
    if ("motionGroupId" in to) {
      if (to.motionGroupId !== this.jogger.motionGroupId) return null
      target = trajectoryTargetOf(to)
    } else {
      target = to
    }
    return target.type === "cartesian"
      ? { ...target, tcpId: target.tcpId || this.joggingStore.selectedTcpId }
      : target
  }

  /** The execution state that the motion stream reports, e.g. "RUNNING" */
  get executionState() {
    return this.motionStream.rapidlyChangingMotionState.execute?.details?.state
      .kind
  }

  /**
   * Plans a trajectory from the current joints to the target and initializes
   * it on the execution websocket. The store is "planned" once NOVA accepted
   * it. Returns a planner rejection as a value; throws while the app locks
   * the robot or the robot may not move (see
   * `TrajectoryExecutionStoreOptions`), also when that came to be while the
   * planner worked, and when the planner cannot be reached. A target that
   * cannot be planned leaves no trajectory, also not the one before it on
   * the controller.
   *
   * `to` is a target, or a pose as an app saves it (`RobotPose`): its joints,
   * or the pose of its own TCP in its own coordinate system, whatever is
   * selected. Throws for a pose of another motion group, and plans nothing
   * then.
   */
  async planTrajectory(
    to: TrajectoryTarget | RobotPose,
  ): Promise<PlanTrajectoryResult> {
    const target = this.targetOf(to)
    if (!target) {
      throw new Error(
        `Not planning a pose of motion group "${(to as RobotPose).motionGroupId}" for motion group "${this.jogger.motionGroupId}"`,
      )
    }
    await this.dropPlanIfRefused()

    // A trajectory that the store dropped is still on the controller: the
    // robot arrived, the move failed, or NOVA refused it. The next one gets
    // a new execution session, as the first one had, so it does not depend
    // on what NOVA does with another trajectory on that one.
    if (this.armed && !this.plannedTrajectory) {
      await this.stopAndReset()
    }

    await this.ensureMovementOwnership()

    const currentJoints =
      this.motionStream.rapidlyChangingMotionState.joint_position ?? []

    const { cycle_time, mounting, motion_group_model } =
      this.motionStream.description

    // The trajectory is the selected TCP's, also to the pose of another one:
    // its velocity limit is the selected TCP's as well
    const selectedTcpId = this.joggingStore.selectedTcpId
    const tcp_offset = selectedTcpId
      ? this.motionStream.tcpOffsetOf(selectedTcpId)
      : undefined

    const motion_group_setup = {
      // The model the jogger plans step jogs with: the custom copy that holds
      // this robot's data, if the app gave one
      motion_group_model:
        this.jogger.options?.motionGroupModel ?? motion_group_model,
      cycle_time: cycle_time ?? 0,
      mounting,
      ...(tcp_offset && { tcp_offset }),
    }

    // The velocity that shows now is planned into the trajectory
    const velocity = this.velocityFor(target)

    let motionCommand: MotionCommand
    if (target.type === "cartesian") {
      let targetPose = target.pose
      const coordinateSystemId = target.coordinateSystemId || "world"
      if (coordinateSystemId !== "world") {
        try {
          // PathCartesianPTP expects world coordinates. The TCP offset
          // remains handled separately by motion_group_setup.
          targetPose = transformPoseToCoordinateSystem(
            {
              pose: {
                position: targetPose.position ?? [0, 0, 0],
                orientation: targetPose.orientation ?? [0, 0, 0],
              },
              coordinateSystemId,
            },
            "world",
            this.joggingStore.coordSystems,
          ).pose
        } catch {
          // A saved pose may refer to a deleted frame. Never plan its local
          // coordinates as world coordinates or leave an old plan armed.
          await this.dropPlan()
          return { ok: false, errorFeedbackName: "FeedbackUnknown" }
        }
      }

      // The planner takes the pose as the one of the TCP at tcp_offset, or
      // of the flange without one. Off by a whole tool, if that is another.
      const poseTcpId = target.tcpId
      const poseTcpOffset = poseTcpId
        ? this.motionStream.tcpOffsetOf(poseTcpId)
        : FLANGE_OFFSET
      if (!poseTcpOffset || (selectedTcpId && !tcp_offset)) {
        await this.dropPlan()
        return { ok: false, errorFeedbackName: "FeedbackUnknown" }
      }
      if (poseTcpId !== selectedTcpId) {
        targetPose = transformPoseToTcp(
          targetPose,
          poseTcpOffset,
          tcp_offset ?? FLANGE_OFFSET,
        )
      }

      motionCommand = {
        limits_override: {
          tcp_velocity_limit: velocity,
        },
        path: {
          target_pose: targetPose,
          path_definition_name: "PathCartesianPTP",
        },
      }
    } else {
      motionCommand = {
        limits_override: {
          joint_velocity_limits: Array(currentJoints.length).fill(velocity),
        },
        path: {
          target_joint_position: target.joints,
          path_definition_name: "PathJointPTP",
        },
      }
    }

    // After an await, so no longer in the action of planTrajectory
    runInAction(() => {
      this.lastError = null
      this.trajectoryState = "planning"
    })

    let planned: PlanTrajectoryResponse
    try {
      planned = await this.jogger.nova.api.trajectoryPlanning.planTrajectory(
        this.jogger.cellId,
        {
          motion_group_setup,
          start_joint_position: currentJoints,
          motion_commands: [motionCommand],
        },
      )
    } catch (err) {
      // Not a planner verdict but a transport failure: do not stay "planning"
      await this.dropPlan()
      throw err
    }
    const trajectory = planned.response

    // A failed plan comes back as a regular 200 response carrying
    // error_feedback with the actual failure reason (out of workspace,
    // singularity, joint limit, ...). This is an expected outcome of typing
    // in an arbitrary target pose, so it's reported as a result value rather
    // than thrown.
    if ("error_feedback" in trajectory) {
      const errorFeedbackName =
        (trajectory.error_feedback as { error_feedback_name?: string })
          ?.error_feedback_name ?? "FeedbackUnknown"
      await this.dropPlan()
      return { ok: false, errorFeedbackName }
    }

    const trajectoryJoints = trajectory.joint_positions
    const startJoints = trajectoryJoints[0]
    const endJoints = trajectoryJoints[trajectoryJoints.length - 1]

    if (!startJoints || !endJoints) {
      await this.dropPlan()
      throw new Error("Trajectory returned invalid joint positions")
    }

    const initRequest: InitializeMovementRequest = {
      message_type: "InitializeMovementRequest",
      trajectory: {
        message_type: "TrajectoryData",
        motion_group: this.jogger.motionGroupId,
        tcp: selectedTcpId || undefined,
        data: trajectory,
      },
    }

    // Planning took a round trip: the robot may no longer move by now
    await this.dropPlanIfRefused()
    this.socket.sendJson(initRequest)
    runInAction(() => {
      this.armed = true
      this.plannedTrajectory = { startJoints, endJoints }
      this.plannedFor = { target: copyOfTarget(target), velocity }
    })

    return { ok: true }
  }

  /**
   * The Move to button is held: starts the motion along the planned
   * trajectory, or goes on with a paused one. Returns whether the robot moves
   * for this hold: not without a trajectory that NOVA accepted, not while
   * the move before it still stops, not along a trajectory that was
   * planned with another velocity than now
   * ({@link TrajectoryExecutionStore.isPlanOutdated}), and not while the
   * robot may not move or the app locks it (see
   * `TrajectoryExecutionStoreOptions`). Safe to repeat while held.
   * {@link TrajectoryExecutionStore.release} ends the hold.
   *
   * `to` is where the button says it moves to, as `planTrajectory` got it:
   * the robot does not move along a trajectory that was planned for another
   * target, e.g. while the plan for the shown one is still to come or
   * failed, nor for a pose of another motion group. Without it, the hold
   * starts whatever is planned.
   */
  hold(to?: TrajectoryTarget | RobotPose): boolean {
    if (!this.plannedTrajectory) return false
    if (to) {
      const target = this.targetOf(to)
      if (
        !target ||
        !(this.plannedFor && sameTarget(target, this.plannedFor.target))
      ) {
        return false
      }
    }
    // Held already: a second start would be one too many. Not after the
    // release: then the pause is to come, or on its way.
    if (this.motion === "starting") return !this.releaseOnStart
    if (this.trajectoryState === "moving") return this.motion === "running"

    if (
      this.trajectoryState !== "planned" ||
      this.motion === "pausing" ||
      this.executionState === "RUNNING" ||
      // A move starts at the velocity that shows, or not at all
      this.isPlanOutdated ||
      // NOVA would switch the controller to control mode for the start
      this.refusal() !== null
    ) {
      return false
    }
    this.sendStart()
    return true
  }

  /**
   * The Move to button was let go: pauses the motion. Whatever the motion
   * stream shows by then, and also when the plan is gone here: only NOVA's
   * own word that the trajectory ended makes a pause needless. A release
   * before NOVA confirmed the start pauses as soon as it does, however late.
   * Resolves once the robot stands still; the trajectory stays planned, so
   * `hold` goes on from there. Does nothing when nothing moves, and is safe
   * to repeat.
   */
  async release() {
    if (this.motion === "starting") {
      // NOVA pauses only what it has started: the pause follows its
      // confirmation, see START_RECEIVED in handleMessage
      this.releaseOnStart = true
      await when(() => this.motion !== "starting")
    } else if (this.motion === "running") {
      this.sendPause()
    }

    if (this.motion === "pausing") {
      await this.settlePause()
    }
  }

  /**
   * Starts the motion along the planned trajectory. For a button that is
   * held, use {@link TrajectoryExecutionStore.hold}. Throws when nothing can
   * start, and while the robot may not move or the app locks it (see
   * `TrajectoryExecutionStoreOptions`).
   */
  start() {
    if (!this.plannedTrajectory) {
      throw new Error("Cannot start trajectory: no planned trajectory exists")
    }

    if (this.trajectoryState !== "planned") {
      throw new Error(
        `Cannot start trajectory: expected state "planned", got "${this.trajectoryState}"`,
      )
    }

    if (this.executionState === "RUNNING") {
      throw new Error("Cannot start trajectory: robot is already running")
    }

    // One start is on its way already. A second one would also take back a
    // release that waits for the first.
    if (this.motion === "starting") return

    // NOVA would switch the controller to control mode for the start
    const refusal = this.refusal()
    if (refusal) {
      throw new Error(`Cannot start trajectory: ${refusal}`)
    }

    this.sendStart()
  }

  /**
   * Why the store sends the robot no trajectory and no start now, or null:
   * the app locks the robot, or the robot may not move
   */
  private refusal(): string | null {
    if (this.options.isLocked?.()) return "the robot is locked"
    const reason = this.options.notMoveableReason?.()
    return reason ? `the robot may not move (${reason.code})` : null
  }

  /**
   * Drops the plan and throws while the store sends the robot no
   * trajectory, see {@link TrajectoryExecutionStore.planTrajectory}
   */
  private async dropPlanIfRefused() {
    const refusal = this.refusal()
    if (refusal) {
      await this.dropPlan()
      throw new Error(`Cannot plan trajectory: ${refusal}`)
    }
  }

  /**
   * Pauses the motion. Resolves once the robot stands still; the trajectory
   * stays planned, so `start` goes on from there. For a button that was let
   * go, use {@link TrajectoryExecutionStore.release}.
   */
  async pause() {
    if (this.trajectoryState !== "moving") {
      throw new Error(
        `Cannot pause trajectory: expected state "moving", got "${this.trajectoryState}"`,
      )
    }

    // Not refused for what the motion stream shows: NOVA confirmed a start,
    // and the stream may still show the pause before it
    this.sendPause()
    await this.settlePause()
  }

  /**
   * Stops a moving robot, drops the trajectory and hands the controller's
   * execution session back: closes the execution websocket and opens a new
   * one for the next plan
   */
  async stopAndReset() {
    try {
      if (
        this.executionState === "RUNNING" ||
        this.trajectoryState === "moving" ||
        // Also a start that NOVA has not confirmed: the pause goes right
        // behind it, and the websocket closes in any case
        this.motion
      ) {
        this.sendPause()
        await this.waitUntilStopped()
      }
    } catch (err) {
      this.logger.warn("Failed to stop trajectory execution cleanly", err)
    } finally {
      this.reset()
      this.closeSocket()
      // A store that is disposed opens nothing: an app may still drop its
      // plan, e.g. a panel that goes away after its session
      if (!this.disposed) this.socket = this.openSocket()
    }
  }

  /**
   * Drops the planned trajectory here, without telling NOVA: it keeps the
   * trajectory and the execution session, see
   * {@link TrajectoryExecutionStore.holdsExecutionSession}
   */
  reset() {
    this.plannedTrajectory = null
    this.plannedFor = null
    this.trajectoryState = "idle"
  }

  /**
   * Drops the plan because its next target cannot be planned. The trajectory
   * before it is still armed on the controller, so the execution session goes
   * back as well: with no plan here, nothing else would ask for that.
   */
  private async dropPlan() {
    if (this.armed) {
      await this.stopAndReset()
    } else {
      this.reset()
    }
  }

  /** Removes {@link TrajectoryExecutionStore.lastError} */
  clearError() {
    this.lastError = null
  }

  /**
   * Closes the execution websocket and stops following the motion stream.
   * No execution websocket opens afterwards.
   */
  dispose() {
    this.disposed = true
    for (const dispose of this.disposers) {
      dispose()
    }
    this.closeSocket()
  }

  /**
   * The velocity limit of a trajectory to a target: the jogging store's
   * translation velocity (mm/s) for a pose, and for joints the velocity
   * they are jogged with, which is its rotation velocity (rad/s), or its
   * translation velocity (mm/s) for linear axes
   */
  private velocityFor(target: TrajectoryTarget) {
    const linear =
      target.type === "cartesian" ||
      this.joggingStore.jointType === JointTypeEnum.PrismaticJoint
    return linear
      ? this.joggingStore.translationVelocityMmPerSec
      : this.joggingStore.rotationVelocityRadsPerSec
  }

  /** Ends continuous jogging, unless the app has its own way */
  private async ensureMovementOwnership() {
    if (this.options.ensureMovementOwnership) {
      await this.options.ensureMovementOwnership()
      return
    }

    if (this.jogger.mode === "trajectory") {
      return
    }

    await this.joggingStore.deactivate()
    await this.jogger.setJoggingMode("trajectory")
  }

  private sendStart() {
    const request: StartMovementRequest = {
      message_type: "StartMovementRequest",
      direction: "DIRECTION_FORWARD",
    }
    this.socket.sendJson(request)
    this.motion = "starting"
    this.releaseOnStart = false
  }

  /** Sends the pause of the move, once */
  private sendPause() {
    if (this.motion === "pausing") return

    const request: PauseMovementRequest = {
      message_type: "PauseMovementRequest",
    }
    this.socket.sendJson(request)
    this.motion = "pausing"
  }

  /**
   * After a pause: once the robot stands still, the trajectory is planned
   * again. Not when the robot was started again meanwhile: that move has a
   * pause of its own to wait for.
   */
  private async settlePause() {
    await this.waitUntilStopped()

    runInAction(() => {
      if (this.motion !== "pausing") return

      this.motion = null
      if (
        this.trajectoryState === "moving" ||
        this.trajectoryState === "stopping"
      ) {
        this.trajectoryState = this.plannedTrajectory ? "planned" : "idle"
      }
    })
  }

  /** Resolves once the motion stream reports that the robot stands still */
  private async waitUntilStopped() {
    await when(() => this.motionStream.rapidlyChangingMotionState.standstill)
  }

  private handleMessage(event: MessageEvent) {
    const data = tryParseJson(event.data)?.result as
      | ExecuteTrajectoryResponse
      | undefined
    if (!data) return

    switch (data.kind) {
      case "INITIALIZE_RECEIVED":
        // NOVA refuses with add_trajectory_error, or with a message for an
        // invalid request, as RobotJogger's steps read it too
        if (data.add_trajectory_error || data.message) {
          this.lastError =
            data.add_trajectory_error?.message ??
            data.message ??
            "NOVA refused the trajectory"
          this.reset()
        } else {
          this.trajectoryState = "planned"
        }
        break
      case "START_RECEIVED":
        // NOVA has taken the start
        this.motion = "running"
        this.trajectoryState = "moving"
        if (this.releaseOnStart) {
          // The hold ended before this confirmation, however long ago:
          // nobody holds the move that starts now
          this.releaseOnStart = false
          this.sendPause()
          void this.settlePause()
        }
        break
      case "PAUSE_RECEIVED":
        // Only an interim state while the robot is still decelerating.
        // pause() waits on the motion stream, which settles as soon as the
        // robot stands still -- for a robot that was already at its target
        // that happens before this acknowledgement arrives. Re-entering
        // "stopping" then would strand the Move to button: nothing writes
        // trajectoryState afterwards.
        if (this.trajectoryState === "moving") {
          this.trajectoryState = "stopping"
        }
        break
      case "MOTION_ERROR":
        this.lastError = data.message
        // NOVA's answer to a start it did not take: none is on its way any
        // more. A move that it had confirmed stays one to pause, which a
        // release still does.
        if (this.motion === "starting") {
          this.motion = null
        }
        this.reset()
        break
    }
  }

  private openSocket() {
    const socket = this.jogger.nova.openReconnectingWebsocket(
      `/cells/${this.jogger.cellId}/controllers/${this.motionStream.controllerId}/execution/trajectory`,
    )
    socket.addEventListener("message", this.handleMessage)
    return socket
  }

  private closeSocket() {
    this.socket.removeEventListener("message", this.handleMessage)
    this.socket.dispose()
    // The execution session ends with its websocket, and so does its move
    this.armed = false
    this.motion = null
  }
}

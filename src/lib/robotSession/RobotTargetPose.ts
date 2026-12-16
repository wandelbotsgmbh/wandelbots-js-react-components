import {
  type IReactionDisposer,
  makeAutoObservable,
  reaction,
  runInAction,
} from "mobx"
import type { JoggingStore } from "../../components/jogging/JoggingStore"
import {
  jointsToText,
  parseJointsText,
  parsePoseText,
  poseToText,
} from "../../components/robotControl/poseText"
import type { ConnectionLogger } from "../connectionLogger"
import { planErrorTranslationKey } from "../planErrorTranslation"
import type { TrajectoryExecutionStore } from "../TrajectoryExecutionStore"
import type { RobotLiveState } from "./RobotLiveState"
import { type RobotPose, sameRobotPose, trajectoryTargetOf } from "./robotPose"

// Ported from RobotPad (src/jogging/TargetPoseStore.ts)

/**
 * A typed-in target pose that has been confirmed by the user. While one is
 * staged it replaces the live pose in the pose field, and -- if planning
 * succeeded -- can be driven to with Move to, stored, or discarded again.
 */
export type StagedTargetPose = {
  pose: RobotPose
  displayString: string
  /**
   * Translation key of why the robot cannot move to this pose: its planning
   * failed, or the move to it did. null if the plan succeeded and the
   * trajectory is ready to execute.
   */
  errorKey: string | null
  /**
   * NOVA's reason for a failed move, the `message` of the text of
   * `errorKey`: `t(errorKey, { message: errorMessage })`
   */
  errorMessage?: string
}

/** The move to a pose failed: NOVA refused its trajectory, or stopped it */
const MOVE_FAILED_KEY = "Jogging.TargetPose.Error.MoveFailed.lb"

/** What the target pose reads of its session */
type TargetPoseParts = {
  motionGroupId: string
  state: Pick<
    RobotLiveState,
    "jointPose" | "displayedTcpPose" | "displayedTcpPoseReference" | "isAt"
  >
  jogging: Pick<JoggingStore, "selectedTabId">
  trajectory: Pick<
    TrajectoryExecutionStore,
    | "planTrajectory"
    | "stopAndReset"
    | "hold"
    | "release"
    | "trajectoryState"
    | "executionState"
    | "isPlanOutdated"
    | "lastError"
    | "holdsExecutionSession"
  >
  /**
   * Why the robot may not move now, or null: a typed pose plans nothing
   * then, and Move to starts nothing
   */
  notMoveableReason: () => unknown
}

/**
 * A typed-in target pose of a robot (RB-3805): lets the user type in a
 * cartesian pose or joint configuration, validates it, and stages it by
 * planning a trajectory to it, so Move to can drive there. The text is read
 * like the displayed pose it replaces: in the selected TCP and coordinate
 * system, or as the joints on the joint tab. An app with a pose field of its
 * own stages the pose as numbers with {@link RobotTargetPose.plan}.
 */
export class RobotTargetPose {
  /** True while the field is an input the user is typing into */
  editing = false

  /** Current contents of the input while editing */
  draft = ""

  /** True while a confirmed pose is being planned against the backend */
  confirming = false

  staged: StagedTargetPose | null = null

  /**
   * How often another flow took over from the typed pose, see
   * {@link RobotTargetPose.handOver}: a pose field plans no text that was
   * typed before the last one
   */
  handOvers = 0

  /**
   * Runs before a confirmed pose is planned, e.g. to release another flow
   * that holds the trajectory (RobotPad: a selected saved pose). It also
   * runs between two plans, for the pose asked for while the one before was
   * planned: {@link RobotTargetPose.confirming} is true then, so it must not
   * wait for that to turn false.
   */
  onBeforePlan?: () => Promise<void>

  /**
   * True once the staged pose's trajectory has actually driven the robot.
   * Tells "the robot moved here and arrived" apart from "this pose was typed
   * for where the robot already stands", which must stay staged.
   */
  private moveStarted = false

  /** The pose asked for while another was planned: planned once it ends */
  private next: RobotPose | null = null

  /**
   * The running plan was overtaken by a reset ("release": its trajectory
   * goes back) or by another flow's plan ("keep"): its pose is not staged
   */
  private overtaken: "release" | "keep" | null = null

  private readonly disposers: IReactionDisposer[] = []

  /** @internal The session makes it, see RobotSession */
  constructor(
    private readonly robot: TargetPoseParts,
    private readonly logger: ConnectionLogger,
  ) {
    makeAutoObservable<
      this,
      "robot" | "logger" | "disposers" | "next" | "overtaken"
    >(
      this,
      {
        robot: false,
        logger: false,
        disposers: false,
        onBeforePlan: false,
        next: false,
        overtaken: false,
      },
      { autoBind: true },
    )

    // The staged pose belongs to the tab it was typed on -- a cartesian
    // string is meaningless on the joints tab and vice versa.
    this.disposers.push(
      reaction(
        () => this.robot.jogging.selectedTabId,
        () => {
          if (this.editing || this.staged) {
            void this.resetToLive()
          }
        },
      ),
    )

    // A finished typed-pose move must restore the live readout as well as
    // release the execution session. Otherwise the field keeps showing the
    // completed target during later jogs, or the still-open session prevents
    // jogging with "already used for 'ExecuteTrajectory'". Only reset after
    // completion: a move paused short of the target still needs its staged
    // target to resume.
    this.disposers.push(
      reaction(
        () => ({
          trajectoryState: this.robot.trajectory.trajectoryState,
          executionState: this.robot.trajectory.executionState,
          isRobotAtStagedPose: this.isRobotAtStagedPose,
        }),
        ({ trajectoryState, executionState, isRobotAtStagedPose }) => {
          if (!this.stagedPose) return

          if (trajectoryState === "moving") {
            this.moveStarted = true
            return
          }

          // Releasing Move to on arrival pauses the trajectory a hair before
          // its end, so no completed-trajectory report ever arrives -- the
          // execution state goes to a user pause, or straight back to none.
          // The robot standing on the target after a move is the reliable
          // signal that it is over.
          const arrived =
            executionState === "END_OF_TRAJECTORY" ||
            (this.moveStarted &&
              isRobotAtStagedPose &&
              trajectoryState !== "stopping")

          if (arrived) {
            void this.resetToLive()
          }
        },
      ),
    )

    // A move that fails must show: NOVA refuses the trajectory of the staged
    // pose, or stops the move along it. The trajectory store drops its plan
    // then, so the pose is no longer one to move to, and says why. The reason
    // is kept with the pose: an app may show the store's error itself and
    // clear it at once (RobotPad does).
    this.disposers.push(
      reaction(
        () => this.robot.trajectory.lastError,
        (message) => {
          if (message && this.staged && !this.staged.errorKey) {
            this.staged = {
              ...this.staged,
              errorKey: MOVE_FAILED_KEY,
              errorMessage: message,
            }
          }
        },
      ),
    )

    // A move runs at the velocity that shows when it starts. The trajectory
    // carries the velocity it was planned with, and does not start once the
    // jogging store has another one: the staged pose is planned again then.
    // Not while the robot moves along it: that move keeps its velocity, and
    // what is left of it is planned once the robot stopped.
    this.disposers.push(
      reaction(
        () =>
          !this.confirming &&
          this.robot.trajectory.trajectoryState === "planned" &&
          this.robot.trajectory.isPlanOutdated,
        (outdated) => {
          // Only a staged pose's trajectory: an app plans its own again
          if (outdated && this.stagedPose) {
            void this.plan(this.stagedPose)
          }
        },
      ),
    )
  }

  dispose() {
    for (const dispose of this.disposers) {
      dispose()
    }
  }

  get phase(): "view" | "editing" | "staged" | "error" {
    if (this.editing) return "editing"
    if (this.staged) return this.staged.errorKey ? "error" : "staged"
    return "view"
  }

  private get isJointTab() {
    return this.robot.jogging.selectedTabId === "joint"
  }

  /** The live pose as text: the joints on the joint tab, else the TCP pose */
  get liveDisplayString() {
    if (this.isJointTab) {
      return jointsToText(this.robot.state.jointPose)
    }
    // A motion group that reports no TCP pose (a positioner) shows none
    const pose = this.robot.state.displayedTcpPose
    return pose ? poseToText(pose) : ""
  }

  /** What the field shows outside of edit mode: staged value or live pose */
  get displayString() {
    return this.staged?.displayString ?? this.liveDisplayString
  }

  /** Parsed form of the draft, or null while it is not a valid pose */
  private get parsedDraft(): RobotPose | null {
    const { state, motionGroupId } = this.robot

    if (this.isJointTab) {
      const joints = parseJointsText(this.draft, state.jointPose.length)
      if (!joints) return null
      return { type: "joint", motionGroupId, joints }
    }

    const parsed = parsePoseText(this.draft)
    if (!parsed) return null

    // The typed values are read in the currently displayed coordinate system
    // and TCP, exactly like the displayed pose they replace. Without a
    // displayed pose there is no TCP to read them for.
    if (!state.displayedTcpPose) return null
    const reference = state.displayedTcpPoseReference
    return {
      type: "cartesian",
      motionGroupId,
      tcpPose: {
        pose: { position: parsed.position, orientation: parsed.orientation },
        coordSystemId: reference.coordinateSystemId,
        tcpId: reference.tcpId,
      },
    }
  }

  get draftValid() {
    return this.parsedDraft !== null
  }

  beginEdit() {
    this.draft = this.displayString
    this.editing = true
  }

  setDraft(text: string) {
    this.draft = text
  }

  cancelEdit() {
    this.editing = false
    this.draft = ""
  }

  /**
   * Confirms the edit: plans the pose in the draft and stages it, see
   * {@link RobotTargetPose.plan}. Does nothing while the draft is no pose.
   */
  async confirmEdit() {
    const pose = this.parsedDraft
    if (!pose) return
    await this.plan(pose)
  }

  /**
   * Stages a pose: validates it against the backend by planning a trajectory
   * to it. On success the trajectory is left initialized on the execution
   * socket, so Move to is armed immediately; on a planner rejection the pose
   * stays staged with the failure explanation, as it does when the move to
   * it fails later: planning it again is the way out. While the robot may
   * not move,
   * it plans nothing and drops the pose that was staged before: the one
   * asked for last is the one to show, and no other may stay armed behind
   * it.
   *
   * The pose asked for last wins: asked for while another pose is planned,
   * it is planned once that plan ends, in place of any asked for in
   * between, and the overtaken pose is not staged. Neither is a pose whose
   * plan ends after {@link RobotTargetPose.resetToLive} or
   * {@link RobotTargetPose.clear}.
   *
   * What {@link RobotTargetPose.confirmEdit} does with the text of the
   * draft, for an app that has the pose as numbers: a cartesian pose is of
   * its own TCP and in its own coordinate system, whatever is displayed.
   */
  async plan(pose: RobotPose) {
    if (this.confirming) {
      this.next = pose
      return
    }

    this.confirming = true
    try {
      let wanted: RobotPose | null = pose
      while (wanted) {
        this.next = null
        this.overtaken = null
        // Planning a motion needs a robot that may move at all. Refusing
        // here keeps the planner from rejecting the request for a reason
        // that has nothing to do with the coordinates.
        if (this.robot.notMoveableReason()) {
          await this.dropStaged()
          return
        }
        wanted = await this.planOne(wanted)
      }
    } finally {
      runInAction(() => {
        this.confirming = false
      })
    }
  }

  /**
   * Plans one pose and stages it, unless it was overtaken meanwhile.
   * Returns the pose to plan next, if one was asked for.
   */
  private async planOne(pose: RobotPose): Promise<RobotPose | null> {
    const displayString =
      pose.type === "joint"
        ? jointsToText(pose.joints)
        : poseToText(pose.tcpPose.pose)

    let staged: StagedTargetPose
    let armed = false
    try {
      await this.onBeforePlan?.()
      const result = await this.robot.trajectory.planTrajectory(
        trajectoryTargetOf(pose),
      )
      armed = result.ok
      staged = {
        pose,
        displayString,
        errorKey: result.ok
          ? null
          : planErrorTranslationKey(result.errorFeedbackName),
      }
    } catch (err) {
      // Transport-level failure (connection loss etc.), not a planner verdict
      this.logger.warn("Failed to plan trajectory to typed pose", err)
      staged = {
        pose,
        displayString,
        errorKey: "Jogging.TargetPose.Error.PlanningFailed.lb",
      }
    }

    // A newer pose replaces this plan's trajectory with its own
    if (this.next) return this.next
    if (this.overtaken === "release") {
      if (armed || this.robot.trajectory.holdsExecutionSession) {
        await this.robot.trajectory.stopAndReset()
      }
      return null
    }
    if (this.overtaken === "keep") return null

    runInAction(() => {
      this.staged = staged
      this.editing = false
      this.draft = ""
    })
    return null
  }

  /**
   * The Move to button is held: the robot moves to the staged pose while it
   * is, see {@link TrajectoryExecutionStore.hold}. `pose` is the pose that
   * the button's panel shows: nothing moves unless that is the staged pose,
   * so a panel that shows another one (its plan is still to come, or was
   * refused) cannot start the move to this one. Nothing moves while the
   * robot may not move either: the staged pose stays for when it may.
   * Returns whether the robot moves for this hold.
   * {@link RobotTargetPose.releaseMove} ends the hold.
   */
  holdMove(pose: RobotPose): boolean {
    const staged = this.stagedPose
    if (!staged || !sameRobotPose(staged, pose)) return false
    // NOVA would switch the controller to control mode for the start
    if (this.robot.notMoveableReason()) return false
    return this.robot.trajectory.hold(trajectoryTargetOf(staged))
  }

  /**
   * The Move to button was let go: the robot stops, see
   * {@link TrajectoryExecutionStore.release}. Safe to call without a hold.
   */
  async releaseMove() {
    await this.robot.trajectory.release()
  }

  /** Discards the staged pose and shows the live pose again */
  async resetToLive() {
    this.editing = false
    this.draft = ""
    this.next = null
    // A plan that ends now hands back the trajectory it left armed
    if (this.confirming) this.overtaken = "release"
    await this.dropStaged()
  }

  /** Drops the staged pose and hands the trajectory that was planned to it back */
  private async dropStaged() {
    const staged = this.staged
    this.staged = null
    this.moveStarted = false

    // Also after a failed move: its trajectory is no longer planned here,
    // but NOVA holds it until the execution session goes back
    if (
      staged &&
      (!staged.errorKey || this.robot.trajectory.holdsExecutionSession)
    ) {
      await this.robot.trajectory.stopAndReset()
    }
  }

  /**
   * The user chose another flow's move (RobotPad: selected a saved pose):
   * {@link RobotTargetPose.clear}, and a text that was typed before and is
   * not planned yet stays unplanned, as the newer choice wins. Call it when
   * the user chooses, not when the other flow plans: by then the user may be
   * typing the next pose.
   */
  handOver() {
    this.clear()
    this.handOvers += 1
  }

  /**
   * Drops the staged pose and the edit without touching the trajectory: for
   * when another flow plans its own (RobotPad: each plan of the selected
   * saved pose). A text that is being typed is planned still, see
   * {@link RobotTargetPose.handOver}.
   */
  clear() {
    this.editing = false
    this.staged = null
    this.next = null
    // The other flow's trajectory: a plan that ends now leaves it alone
    if (this.confirming && !this.overtaken) this.overtaken = "keep"
  }

  /** The staged pose, if it is valid to store or move to */
  get stagedPose(): RobotPose | null {
    if (!this.staged || this.staged.errorKey) return null
    return this.staged.pose
  }

  /** True when the robot has arrived at (or already was at) the staged pose */
  get isRobotAtStagedPose(): boolean {
    if (!this.stagedPose) return false
    return this.robot.state.isAt(this.stagedPose)
  }
}

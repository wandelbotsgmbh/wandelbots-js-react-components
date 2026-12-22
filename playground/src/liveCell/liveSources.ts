import type {
  CoordinateSystem,
  DHParameter,
  KinematicModel,
  MotionGroupDescription,
  MotionGroupState,
} from "@wandelbots/nova-js/v2"
import { observable, runInAction } from "mobx"
import { useEffect, useMemo, useState } from "react"
import { motionStateStreamPath } from "../../../src/lib/motionStateStreamPath"
import type { PlaygroundInstance } from "../instance"

/** A state stream: the websocket that nova-js opens */
type StateSocket = ReturnType<
  PlaygroundInstance["nova"]["openReconnectingWebsocket"]
>

/** A controller of the cell and its motion groups, as the cell lists them */
export type CellController = {
  controller: string
  /** Its motion groups, e.g. ["1@fanuc"]; empty while it still starts */
  motionGroups: string[]
  /** Why its state could not be read, e.g. a virtual robot that still starts */
  error?: string
}

/** All controllers of the cell, each with the motion groups of its state */
export async function discoverCell({
  nova,
  cellId,
}: PlaygroundInstance): Promise<CellController[]> {
  const controllers = await nova.api.controller.listRobotControllers(cellId)
  return Promise.all(
    controllers.map(async (controller) => {
      try {
        const state = await nova.api.controller.getCurrentRobotControllerState(
          cellId,
          controller,
        )
        return {
          controller,
          motionGroups: state.motion_groups.map((group) => group.motion_group),
        }
      } catch (error) {
        return { controller, motionGroups: [], error: messageOf(error) }
      }
    }),
  )
}

/** What the page reads of a motion group, with its live state */
export type MotionGroupSource = {
  motionGroupId: string
  controllerId: string
  description: MotionGroupDescription
  /** The model's kinematics; its chain offset is the current robot data */
  kinematicModel: KinematicModel
  /** The DH parameters, with the values that NOVA leaves out filled in */
  dhParameters: DHParameter[]
  /** The coordinate systems of the motion group's controller */
  coordinateSystems: CoordinateSystem[]
  /** The live motion state, a MobX observable changed in place */
  state: MotionGroupState
}

/** The source of a motion group, or why it could not be loaded */
export type LiveSource =
  | { motionGroupId: string; source: MotionGroupSource }
  | { motionGroupId: string; error: string }
  | { motionGroupId: string; loading: true }

/** The controller of a motion group id, e.g. "fanuc" of "1@fanuc" */
function controllerOf(motionGroupId: string): string {
  return motionGroupId.slice(motionGroupId.indexOf("@") + 1)
}

/**
 * Reads a motion group: its description, kinematic model and controller
 * coordinate systems (GET), and its state stream (a websocket that only
 * receives). Nothing that could move the robot.
 */
async function loadSource(
  { nova, cellId }: PlaygroundInstance,
  motionGroupId: string,
  track: (socket: StateSocket) => void,
): Promise<MotionGroupSource> {
  const controllerId = controllerOf(motionGroupId)
  const description = await nova.api.motionGroup.getMotionGroupDescription(
    cellId,
    controllerId,
    motionGroupId,
  )
  const [kinematicModel, coordinateSystems] = await Promise.all([
    nova.api.motionGroupModels
      .getMotionGroupKinematicModel(description.motion_group_model)
      // A model the catalog does not have: the description's values
      .catch(() => ({}) as KinematicModel),
    nova.api.controller
      .listCoordinateSystems(cellId, controllerId, "ROTATION_VECTOR")
      .then((list) => list ?? []),
  ])

  const socket = nova.openReconnectingWebsocket(
    motionStateStreamPath(cellId, controllerId, motionGroupId),
  )
  track(socket)
  const first = await socket.firstMessage()
  const initial = parseState(first.data)
  if (!initial) throw new Error(`No motion state of ${motionGroupId}`)
  const state = observable(initial)
  // Only what moved changes, as a robot session does it: a message that
  // changes nothing (a robot at rest) draws and renders nothing
  socket.addEventListener("message", (event) => {
    const next = parseState(event.data)
    if (!next) return
    runInAction(() => {
      if (changed(state.joint_position, next.joint_position)) {
        state.joint_position = next.joint_position
      }
      if (
        changed(state.tcp_pose?.position, next.tcp_pose?.position) ||
        changed(state.tcp_pose?.orientation, next.tcp_pose?.orientation)
      ) {
        state.tcp_pose = next.tcp_pose
      }
      if (state.coordinate_system !== next.coordinate_system) {
        state.coordinate_system = next.coordinate_system
      }
      if (state.tcp !== next.tcp) state.tcp = next.tcp
    })
  })

  return {
    motionGroupId,
    controllerId,
    description,
    kinematicModel: {
      ...kinematicModel,
      kinematic_chain_offset:
        kinematicModel.kinematic_chain_offset ??
        description.kinematic_chain_offset,
    },
    dhParameters: (description.dh_parameters ?? []).map((parameter) => ({
      a: 0,
      d: 0,
      alpha: 0,
      theta: 0,
      reverse_rotation_direction: false,
      ...parameter,
    })),
    coordinateSystems,
    state,
  }
}

// Smaller changes of a joint (rad) or a pose value (mm, rad) are noise
const CHANGE_THRESHOLD = 1e-5

/** Whether two lists of numbers differ by more than the noise */
function changed(
  current: readonly number[] | undefined,
  next: readonly number[] | undefined,
): boolean {
  if (!current || !next || current.length !== next.length) {
    return current !== next
  }
  return current.some(
    (value, index) => Math.abs(value - (next[index] ?? 0)) > CHANGE_THRESHOLD,
  )
}

function parseState(data: unknown): MotionGroupState | undefined {
  try {
    return (JSON.parse(String(data)) as { result?: MotionGroupState }).result
  } catch {
    return undefined
  }
}

/**
 * The source of each motion group, loaded in parallel. A motion group that
 * fails to load (a controller that still starts) has its error; the others
 * load all the same. Closes the state streams when the motion groups change
 * or the page closes.
 */
export function useLiveSources(
  instance: PlaygroundInstance,
  motionGroupIds: string[],
): LiveSource[] {
  const key = motionGroupIds.join(",")
  const [sources, setSources] = useState<Record<string, LiveSource>>({})

  // biome-ignore lint/correctness/useExhaustiveDependencies: loads again only for other motion groups
  useEffect(() => {
    let closed = false
    const sockets: StateSocket[] = []
    // A stream opened after the page closed closes at once
    const track = (socket: StateSocket) => {
      if (closed) socket.dispose()
      else sockets.push(socket)
    }
    setSources({})
    for (const motionGroupId of motionGroupIds) {
      loadSource(instance, motionGroupId, track).then(
        (source) => {
          if (closed) return
          setSources((current) => ({
            ...current,
            [motionGroupId]: { motionGroupId, source },
          }))
        },
        (error) => {
          if (closed) return
          setSources((current) => ({
            ...current,
            [motionGroupId]: { motionGroupId, error: messageOf(error) },
          }))
        },
      )
    }
    return () => {
      closed = true
      for (const socket of sockets) socket.dispose()
    }
  }, [instance, key])

  // biome-ignore lint/correctness/useExhaustiveDependencies: the same list for the same motion groups and sources
  return useMemo(
    () =>
      motionGroupIds.map(
        (motionGroupId) =>
          sources[motionGroupId] ?? { motionGroupId, loading: true },
      ),
    [key, sources],
  )
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

import type {
  CoordinateSystem,
  MotionGroupState,
  Pose,
} from "@wandelbots/nova-js/v2"
import type { PlaygroundInstance } from "../instance"
import type { MotionGroupSource } from "./liveSources"
import {
  apiPoseOf,
  type CellMotionGroup,
} from "../../../src/components/cellFrames/cellMotionGroup"
import {
  type CellFrames,
  controllerWorldOf,
  liveCellFramesOf,
} from "../../../src/lib/cellFrames"
import { resolveCoordinateSystemInWorld } from "../../../src/lib/PoseTransformer"
import {
  composePoses,
  type PlainPose,
  poseOf,
  poseOfFrame,
} from "../../../src/lib/poseMath"

const NO_POSE: Pose = { position: [0, 0, 0], orientation: [0, 0, 0] }

/** A coordinate system of a controller, placed in nova_world */
export type PlacedCoordinateSystem = {
  id: string
  name: string
  /** In nova_world, in mm */
  pose: PlainPose
}

/** What the page shows of a motion group, read from the instance */
export type LiveMotionGroup = {
  source: MotionGroupSource
  motionGroupId: string
  controllerId: string
  model: string
  /** The description's mounting M (identity if it has none) */
  mounting: Pose
  /** The kinematic model's `kinematic_chain_offset` (O), or null */
  chainOffset: Pose | null
  /** nova_world as the controller lists it, or null for an old controller */
  novaWorld: PlainPose | null
  /** The controller's world in nova_world */
  controllerWorld: PlainPose
  /** The motion group's frames in nova_world (mm) */
  frames: CellFrames
  /** All coordinate systems of the controller, in nova_world */
  coordinateSystems: PlacedCoordinateSystem[]
}

/** A coordinate system in its controller's world, or null for an unknown id */
function inControllerWorld(
  id: string,
  coordinateSystems: CoordinateSystem[],
): PlainPose | null {
  try {
    return poseOfFrame(resolveCoordinateSystemInWorld(id, coordinateSystems))
  } catch {
    return null
  }
}

/**
 * A motion group as its controller publishes it: the controller's world
 * placed by the inverse of the nova_world it lists (none: nova_world), the
 * mounting M, the chain offset O and the controller's coordinate systems
 */
export function liveMotionGroupOf(source: MotionGroupSource): LiveMotionGroup {
  const { description, kinematicModel, coordinateSystems } = source
  const novaWorld = inControllerWorld("nova_world", coordinateSystems)
  const controllerWorld = controllerWorldOf(novaWorld)
  const mounting = description.mounting ?? NO_POSE
  const chainOffset = kinematicModel.kinematic_chain_offset ?? null

  return {
    source,
    motionGroupId: source.motionGroupId,
    controllerId: source.controllerId,
    model: description.motion_group_model,
    mounting,
    chainOffset,
    novaWorld,
    controllerWorld,
    frames: liveCellFramesOf({
      controllerWorld,
      mounting: poseOf(mounting),
      chainOffset: chainOffset ? poseOf(chainOffset) : undefined,
      motionGroupWorld:
        inControllerWorld("motion_group_world", coordinateSystems) ?? undefined,
    }),
    coordinateSystems: coordinateSystems.flatMap((coordinateSystem) => {
      const id = coordinateSystem.coordinate_system || "world"
      const pose = inControllerWorld(id, coordinateSystems)
      return pose
        ? [
            {
              id,
              name: coordinateSystem.name || id,
              pose: composePoses(controllerWorld, pose),
            },
          ]
        : []
    }),
  }
}

/** The motion group as `CellFramesScene` draws it, with its live state */
export function cellMotionGroupOf(
  instance: PlaygroundInstance,
  live: LiveMotionGroup,
  color: string,
  ghostJoints?: number[] | null,
): CellMotionGroup {
  const { description, kinematicModel, dhParameters, state } = live.source
  return {
    id: live.motionGroupId,
    name: live.motionGroupId,
    color,
    robot: {
      modelFromController: description.motion_group_model,
      serialNumber: description.serial_number,
      dhParameters,
      inverseSolver: kinematicModel.inverse_solver ?? null,
      kinematicChainOffset: live.chainOffset,
      nova: instance.nova,
    },
    mounting: live.mounting,
    controllerWorld: apiPoseOf(live.controllerWorld),
    motionState: state,
    ghostJoints,
  }
}

/**
 * The live TCP pose in the controller's world, from the state's TCP pose and
 * its coordinate system; null for a motion group without a TCP pose
 */
export function tcpInControllerWorld(
  state: MotionGroupState,
  coordinateSystems: CoordinateSystem[],
): PlainPose | null {
  if (!state.tcp_pose) return null
  const frame = inControllerWorld(
    state.coordinate_system || "world",
    coordinateSystems,
  )
  return frame ? composePoses(frame, poseOf(state.tcp_pose)) : null
}

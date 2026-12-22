import type { MotionGroupState, Pose } from "@wandelbots/nova-js/v2"
import {
  type CellFrames,
  cellFramesOf,
  liveCellFramesOf,
} from "../../lib/cellFrames"
import {
  type PlainPose,
  poseOf,
  rotationVectorOfQuaternion,
  scaleVector,
} from "../../lib/poseMath"
import type { RobotModelSource } from "../robotScene/model/robotModelSource"

/** A motion group of a cell, as `CellFramesScene` draws it */
export type CellMotionGroup = {
  /** A key of the motion group, e.g. "0@fanuc" */
  id: string
  /** The name shown at its frames */
  name: string
  /** The colour of its frames and chains */
  color: string
  /**
   * The robot's model: its DH parameters, inverse solver and
   * `kinematicChainOffset` (O). The mounting and joints are below.
   */
  robot: Omit<
    RobotModelSource,
    "rapidlyChangingMotionState" | "mountingPosition" | "mountingQuaternion"
  >
  /**
   * The mounting the controller reports (M): the pose of the DH start in the
   * motion group's world, and of the base plate in nova_world (mm, rotation
   * vector)
   */
  mounting: Pose
  /**
   * The pose of the controller's world in nova_world (the inverse of the
   * nova_world it lists). Without it, the controller's world is taken as
   * S = M · O · M⁻¹, as for the first motion group of a controller.
   */
  controllerWorld?: Pose
  /** The joint positions to show, in rad; see also `motionState` */
  joints?: number[]
  /**
   * The motion state to show instead of `joints`, e.g. a robot session's
   * live state: the robot follows its changes in place
   */
  motionState?: MotionGroupState
  /** Joints drawn as a ghost of the robot, e.g. for a target; none if left out */
  ghostJoints?: number[] | null
}

/** The frames of a motion group in nova_world (mm) */
export function framesOfMotionGroup(motionGroup: CellMotionGroup): CellFrames {
  const offset = motionGroup.robot.kinematicChainOffset
  const chainOffset = offset ? poseOf(offset) : undefined
  if (motionGroup.controllerWorld) {
    return liveCellFramesOf({
      controllerWorld: poseOf(motionGroup.controllerWorld),
      mounting: poseOf(motionGroup.mounting),
      chainOffset,
    })
  }
  return cellFramesOf(poseOf(motionGroup.mounting), chainOffset)
}

/** A pose in mm as a pose in m, for the 3D view */
export function inMetres(pose: PlainPose): PlainPose {
  return {
    position: scaleVector(pose.position, 1 / 1000),
    quaternion: pose.quaternion,
  }
}

/** A plain pose as a pose of the NOVA API (rotation vector) */
export function apiPoseOf(pose: PlainPose): Pose {
  return {
    position: [...pose.position],
    orientation: rotationVectorOfQuaternion(pose.quaternion),
  }
}

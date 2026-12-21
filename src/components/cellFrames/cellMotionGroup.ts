import type { Pose } from "@wandelbots/nova-js/v2"
import { type CellFrames, cellFramesOf } from "../../lib/cellFrames"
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
  /** The joint positions to show, in rad */
  joints: number[]
}

/** The frames of a motion group in nova_world (mm) */
export function framesOfMotionGroup(motionGroup: CellMotionGroup): CellFrames {
  const offset = motionGroup.robot.kinematicChainOffset
  return cellFramesOf(
    poseOf(motionGroup.mounting),
    offset ? poseOf(offset) : undefined,
  )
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

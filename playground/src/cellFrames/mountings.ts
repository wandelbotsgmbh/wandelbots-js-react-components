import type { Pose } from "@wandelbots/nova-js/v2"
import {
  multiplyQuaternions,
  quaternionOfAxisAngle,
  rotationVectorOfQuaternion,
} from "../../../src/lib/poseMath"

/** How a robot is mounted */
export type MountingPreset = "floor" | "pedestal" | "wall" | "ceiling"

export const MOUNTING_PRESETS: { id: MountingPreset; name: string }[] = [
  { id: "floor", name: "Floor" },
  { id: "pedestal", name: "Pedestal, rotated" },
  { id: "wall", name: "Wall" },
  { id: "ceiling", name: "Ceiling" },
]

/** A mounting as the page edits it */
export type MountingSettings = {
  preset: MountingPreset
  /** The base plate's position in nova_world, in mm */
  position: [number, number, number]
  /** The turn about nova_world's Z axis, in degrees */
  yaw: number
}

/** The two robots of the page: one on the left, one on the right */
export type RobotSlot = "left" | "right"

// Where a preset puts each robot, so that both reach the middle of the cell
const PRESET_DEFAULTS: Record<
  RobotSlot,
  Record<MountingPreset, Omit<MountingSettings, "preset">>
> = {
  left: {
    floor: { position: [-700, 0, 0], yaw: 0 },
    pedestal: { position: [-500, -400, 300], yaw: 40 },
    wall: { position: [-1100, 0, 800], yaw: 180 },
    ceiling: { position: [-500, 0, 1400], yaw: 0 },
  },
  right: {
    floor: { position: [700, 0, 0], yaw: 180 },
    pedestal: { position: [500, 400, 300], yaw: -140 },
    wall: { position: [1100, 0, 800], yaw: 0 },
    ceiling: { position: [500, 0, 1400], yaw: 180 },
  },
}

/** The mounting a preset gives a robot */
export function presetMounting(
  slot: RobotSlot,
  preset: MountingPreset,
): MountingSettings {
  const { position, yaw } = PRESET_DEFAULTS[slot][preset]
  return { preset, position: [...position], yaw }
}

const X_AXIS: [number, number, number] = [1, 0, 0]
const Y_AXIS: [number, number, number] = [0, 1, 0]
const Z_AXIS: [number, number, number] = [0, 0, 1]

// The base plate's turn of a preset, before the yaw. A wall robot's base
// points along -X (the wall is on the +X side at yaw 0), a ceiling robot's
// points down.
const PRESET_ROTATIONS = {
  floor: quaternionOfAxisAngle(X_AXIS, 0),
  pedestal: quaternionOfAxisAngle(X_AXIS, 0),
  wall: quaternionOfAxisAngle(Y_AXIS, -Math.PI / 2),
  ceiling: quaternionOfAxisAngle(X_AXIS, Math.PI),
}

/**
 * The mounting (M) of the settings, as the controller would report it: the
 * pose of the DH start in the motion group's world, which is the base
 * plate's pose in nova_world
 */
export function mountingPoseOf({
  preset,
  position,
  yaw,
}: MountingSettings): Pose {
  const rotation = multiplyQuaternions(
    quaternionOfAxisAngle(Z_AXIS, (yaw * Math.PI) / 180),
    PRESET_ROTATIONS[preset],
  )
  return {
    position: [...position],
    orientation: rotationVectorOfQuaternion(rotation),
  }
}

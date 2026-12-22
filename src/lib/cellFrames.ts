import { composePoses, invertPose, type PlainPose } from "./poseMath"

// The frames of the motion groups of one cell, in nova_world (mm). Poses
// compose left to right: `A · B` is B relative to A.
//
// nova_world is one frame per cell, fixed to the ground. Each motion group k
// has:
// - M: its mounting as the controller reports it, the pose of the DH start
//   (the first joint, the "controller base") in the motion group's world.
//   In nova_world, it is the pose of the base plate.
// - O: the kinematic model's `kinematic_chain_offset`, base plate → DH start
//   (FANUC ARC Mate 100iD [0, 0, 450] mm; ABB, KUKA and UR have none).
// - S = M · O · M⁻¹: the shift of the motion group's world. For an offset
//   that only translates, S translates by the mounting's rotation of it.
//
// Then, in nova_world:
// - motion_group_world = S (the controller's default world, which the teach
//   pendant's values are relative to; nova_world when O is none)
// - DH start = S · M = M · O
// - base plate = M
// - TCP = S · (the TCP in the motion group's world)

/** The frames of one motion group, in nova_world */
export type CellFrames = {
  /** The motion group's world: the controller's default world (S) */
  motionGroupWorld: PlainPose
  /** The start of the DH chain, the first joint (M · O) */
  dhStart: PlainPose
  /** The base plate (M) */
  base: PlainPose
}

const NO_OFFSET: PlainPose = {
  position: [0, 0, 0],
  quaternion: { x: 0, y: 0, z: 0, w: 1 },
}

/**
 * The frames of a motion group in nova_world.
 *
 * @param mounting - The mounting the controller reports (M)
 * @param chainOffset - The kinematic model's `kinematic_chain_offset` (O);
 *   none if left out
 */
export function cellFramesOf(
  mounting: PlainPose,
  chainOffset: PlainPose = NO_OFFSET,
): CellFrames {
  const dhStart = composePoses(mounting, chainOffset)
  return {
    motionGroupWorld: composePoses(dhStart, invertPose(mounting)),
    dhStart,
    base: mounting,
  }
}

/**
 * A pose of nova_world in the motion group's world (S⁻¹ · P): a point taught
 * in nova_world as this motion group's controller sees it
 */
export function poseInMotionGroupWorld(
  poseInNovaWorld: PlainPose,
  frames: CellFrames,
): PlainPose {
  return composePoses(invertPose(frames.motionGroupWorld), poseInNovaWorld)
}

/** A pose of the motion group's world in nova_world (S · P) */
export function poseInNovaWorld(
  poseInMotionGroupWorld: PlainPose,
  frames: CellFrames,
): PlainPose {
  return composePoses(frames.motionGroupWorld, poseInMotionGroupWorld)
}

/**
 * A pose of nova_world in the frame of the DH start ((M · O)⁻¹ · P): the
 * flange pose the DH chain must reach for a target in nova_world
 */
export function poseInDhStart(
  poseInNovaWorld: PlainPose,
  frames: CellFrames,
): PlainPose {
  return composePoses(invertPose(frames.dhStart), poseInNovaWorld)
}

// What a controller publishes, after wbr !2484: its coordinate systems are
// relative to its world ("", the controller's default world), and list
// nova_world (S⁻¹ for its first motion group, e.g. [0, 0, -450]),
// motion_group_world (identity) and motion_group_base. The description's
// mounting is the raw controller mounting M: motion_group_world → DH start.
// All controllers of a cell list the same nova_world: the frame the scene
// is drawn in.

/**
 * The pose of a controller's world in nova_world: the inverse of the
 * nova_world that the controller lists. No rotation and no offset for a
 * controller that lists none (wbr before !2484).
 */
export function controllerWorldOf(
  novaWorldInControllerWorld?: PlainPose | null,
): PlainPose {
  return novaWorldInControllerWorld
    ? invertPose(novaWorldInControllerWorld)
    : NO_OFFSET
}

/** What {@link liveCellFramesOf} needs of a motion group, as published */
export type PublishedMotionGroup = {
  /** The controller's world in nova_world, see {@link controllerWorldOf} */
  controllerWorld: PlainPose
  /**
   * The description's mounting: the base plate in the controller's world,
   * matching the kinematic model including its offset (wbr publishes S⁻¹·M;
   * the controller's own mounting M is its motion group coordinate system)
   */
  mounting: PlainPose
  /** The kinematic model's `kinematic_chain_offset` O; none if left out */
  chainOffset?: PlainPose
  /**
   * The coordinate system motion_group_world in the controller's world;
   * identity if left out
   */
  motionGroupWorld?: PlainPose
}

/**
 * The frames of a motion group in nova_world, from what its controller
 * publishes: motion_group_world = W · G (W the controller's world, G its
 * motion_group_world), base plate = W · G · mounting, DH start = base · O.
 * For the first motion group of a controller (nova_world listed as S⁻¹),
 * these are the frames of {@link cellFramesOf}.
 */
export function liveCellFramesOf({
  controllerWorld,
  mounting,
  chainOffset = NO_OFFSET,
  motionGroupWorld = NO_OFFSET,
}: PublishedMotionGroup): CellFrames {
  const world = composePoses(controllerWorld, motionGroupWorld)
  const base = composePoses(world, mounting)
  return {
    motionGroupWorld: world,
    dhStart: composePoses(base, chainOffset),
    base,
  }
}

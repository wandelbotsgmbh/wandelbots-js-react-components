import type { Pose } from "@wandelbots/nova-js/v2"
import { cellFramesOf, poseInDhStart } from "../../../src/lib/cellFrames"
import { solveDhInverseKinematics } from "../../../src/lib/dhKinematics"
import { poseOf } from "../../../src/lib/poseMath"
import type { CellRobotModel } from "./robotModels"

/** The joints of a robot that reaches the target, and whether it reaches it */
export type Reach = { joints: number[]; reached: boolean }

// How many seeds within the joint limits a thorough search tries
const SPREAD_SEEDS = 32

/**
 * The joints with which a robot's flange reaches a target taught in
 * nova_world: the inverse kinematics of its DH chain for the target in the
 * frame of its DH start ((M · O)⁻¹ · P).
 *
 * It starts from the robot's last joints, so that a dragged target moves the
 * robot smoothly, then from its home joints, turned about the first joint and
 * with the wrist turned over. A thorough search (after a new robot or
 * mounting) then also tries seeds spread over the joint limits: a robot on a
 * wall can need its elbow over its head.
 */
export function reachTarget(
  robot: CellRobotModel,
  mounting: Pose,
  target: Pose,
  {
    lastJoints,
    thorough = false,
  }: { lastJoints?: readonly number[]; thorough?: boolean } = {},
): Reach {
  const frames = cellFramesOf(
    poseOf(mounting),
    robot.kinematicChainOffset ? poseOf(robot.kinematicChainOffset) : undefined,
  )
  const flangeTarget = poseInDhStart(poseOf(target), frames)

  const homeSeeds = [0, Math.PI / 2, -Math.PI / 2, Math.PI].flatMap((turn) => {
    const turned = robot.homeJoints.map((value, index) =>
      index === 0 ? value + turn : value,
    )
    return [
      turned,
      turned.map((value, index) => (index === 4 ? -value : value)),
    ]
  })
  const seeds = [
    lastJoints,
    ...homeSeeds,
    ...(thorough ? spreadSeeds(robot) : []),
  ].filter(
    (seed): seed is readonly number[] =>
      seed?.length === robot.homeJoints.length,
  )

  let nearest: Reach & { error: number } = {
    joints: [...(lastJoints ?? robot.homeJoints)],
    reached: false,
    error: Number.POSITIVE_INFINITY,
  }
  for (const seed of seeds) {
    const result = solveDhInverseKinematics({
      dhParameters: robot.dhParameters,
      target: flangeTarget,
      seed,
      limits: robot.limits,
    })
    if (result.converged) return { joints: result.joints, reached: true }
    if (result.positionError < nearest.error) {
      nearest = {
        joints: result.joints,
        reached: false,
        error: result.positionError,
      }
    }
  }
  return { joints: nearest.joints, reached: false }
}

/** Seeds spread over the joint limits, the same at each call */
function spreadSeeds(robot: CellRobotModel): number[][] {
  // A small linear congruential generator with a fixed start
  let state = 12345
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
  return Array.from({ length: SPREAD_SEEDS }, () =>
    robot.limits.map(({ lower, upper }) => lower + next() * (upper - lower)),
  )
}

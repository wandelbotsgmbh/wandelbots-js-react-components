import type { DHParameter, Pose } from "@wandelbots/nova-js/v2"
import type { DhJointLimit } from "../../../src/lib/dhKinematics"

// The robot models of the page "Motion groups in one cell", as static data:
// the page works without an instance. The values come from
// GET /api/v2/motion-group-models/{model}/kinematic, /limit (auto limits)
// and /homejoints of a NOVA test instance (2026-12-21), with the kinematic
// chain offsets of wbr MR !2484.

/** A robot model of the page */
export type CellRobotModel = {
  /** The motion group model, e.g. "FANUC_ARC_Mate_100iD" */
  model: string
  /** The name shown */
  name: string
  inverseSolver: string
  dhParameters: DHParameter[]
  /** base plate → DH start; none for ABB, KUKA and UR */
  kinematicChainOffset?: Pose
  limits: DhJointLimit[]
  /** The home joints: the seed of the inverse kinematics */
  homeJoints: number[]
}

const HALF_PI = Math.PI / 2

function limits(...pairs: [number, number][]): DhJointLimit[] {
  return pairs.map(([lower, upper]) => ({ lower, upper }))
}

export const CELL_ROBOT_MODELS: CellRobotModel[] = [
  {
    model: "FANUC_ARC_Mate_100iD",
    name: "FANUC ARC Mate 100iD",
    inverseSolver: "FanucSphericalWrist",
    dhParameters: [
      { alpha: HALF_PI, theta: 0, a: 75, d: 0 },
      { alpha: 0, theta: HALF_PI, a: 640, d: 0 },
      { alpha: -HALF_PI, theta: 0, a: 195, d: 0 },
      { alpha: HALF_PI, theta: 0, a: 0, d: -700 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: Math.PI, theta: 0, a: 0, d: -75 },
    ],
    kinematicChainOffset: { position: [0, 0, 450], orientation: [0, 0, 0] },
    limits: limits(
      [-2.96706, 2.96706],
      [-2.53073, 1.5708],
      [-1.5708, 3.8659],
      [-3.31613, 3.31613],
      [-2.44346, 2.44346],
      [-4.71239, 4.71239],
    ),
    homeJoints: [0, 0, 0, 0, -HALF_PI, 0],
  },
  {
    model: "STAUBLI_tx2_90",
    name: "Stäubli TX2-90",
    inverseSolver: "StaubliSphericalWrist",
    dhParameters: [
      { alpha: -HALF_PI, theta: 0, a: 50, d: 0 },
      { alpha: 0, theta: -HALF_PI, a: 425, d: 0 },
      { alpha: HALF_PI, theta: HALF_PI, a: 0, d: 50 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: 425 },
      { alpha: HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: 0, theta: 0, a: 0, d: 100 },
    ],
    kinematicChainOffset: { position: [0, 0, 478], orientation: [0, 0, 0] },
    limits: limits(
      [-Math.PI, Math.PI],
      [-2.26893, 2.57436],
      [-2.53073, 2.53073],
      [-4.71239, 4.71239],
      [-2.00713, 2.44346],
      [-4.71239, 4.71239],
    ),
    homeJoints: [0, 0, HALF_PI, 0, HALF_PI, 0],
  },
  {
    model: "Yaskawa_AR1440",
    name: "Yaskawa AR1440",
    inverseSolver: "YaskawaSphericalWrist",
    dhParameters: [
      { alpha: -HALF_PI, theta: 0, a: 155, d: 0 },
      { alpha: Math.PI, theta: -HALF_PI, a: 614, d: 0 },
      { alpha: -HALF_PI, theta: 0, a: 200, d: 0 },
      { alpha: HALF_PI, theta: 0, a: 0, d: -640 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: Math.PI, theta: 0, a: 0, d: -100 },
    ],
    kinematicChainOffset: { position: [0, 0, 450], orientation: [0, 0, 0] },
    limits: limits(
      [-2.96706, 2.96706],
      [-1.5708, 2.70527],
      [-1.48353, 2.618],
      [-3.49067, 3.49067],
      [-2.618, 2.618],
      [-7.94128, 7.94128],
    ),
    homeJoints: [0, 0, 0, 0, -HALF_PI, 0],
  },
  {
    model: "KUKA_KR10_R1100_2",
    name: "KUKA KR 10 R1100-2",
    inverseSolver: "KukaSphericalWrist",
    dhParameters: [
      {
        alpha: -HALF_PI,
        theta: 0,
        a: 25,
        d: 400,
        reverse_rotation_direction: true,
      },
      { alpha: 0, theta: 0, a: 560, d: 0 },
      { alpha: HALF_PI, theta: -HALF_PI, a: 25, d: 0 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: -515 },
      { alpha: HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: Math.PI, theta: Math.PI, a: 0, d: -90 },
    ],
    limits: limits(
      [-2.96706, 2.96706],
      [-3.31613, 0.7854],
      [-2.0944, 2.72271],
      [-3.22886, 3.22886],
      [-2.0944, 2.0944],
      [-6.10865, 6.10865],
    ),
    homeJoints: [0, -HALF_PI, HALF_PI, 0, HALF_PI, Math.PI],
  },
  {
    model: "ABB_1600_145_6",
    name: "ABB IRB 1600-6/1.45",
    inverseSolver: "AbbSphericalWrist",
    dhParameters: [
      { alpha: -HALF_PI, theta: 0, a: 150, d: 486.5 },
      { alpha: 0, theta: -HALF_PI, a: 700, d: 0 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: HALF_PI, theta: 0, a: 0, d: 600 },
      { alpha: -HALF_PI, theta: 0, a: 0, d: 0 },
      { alpha: 0, theta: -Math.PI, a: 0, d: 65 },
    ],
    limits: limits(
      [-Math.PI, Math.PI],
      [-1.5708, 2.0944],
      [-4.27606, 1.13446],
      [-3.49066, 3.49066],
      [-2.00713, 2.00713],
      [-6.98132, 6.98132],
    ),
    homeJoints: [0, 0, 0, 0, HALF_PI, Math.PI],
  },
]

/** The robot model of a model name; the first one for an unknown name */
export function cellRobotModel(model: string): CellRobotModel {
  return (CELL_ROBOT_MODELS.find((entry) => entry.model === model) ??
    CELL_ROBOT_MODELS[0]) as CellRobotModel
}

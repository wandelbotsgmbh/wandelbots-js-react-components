import type { DHParameter } from "@wandelbots/nova-js/v2"
import {
  composePoses,
  multiplyQuaternions,
  type PlainPose,
  type Quat,
  quaternionOfAxisAngle,
  rotateVector,
  rotationVectorOfQuaternion,
  type Vec3,
} from "./poseMath"

// Forward and inverse kinematics of a revolute robot's DH chain, on plain
// numbers in mm and rad. The chain starts at the DH start (the first joint,
// the kinematic model's `kinematic_chain_offset` above the base plate) and
// ends at the flange. Each row is Rz(theta + q) · Tz(d) · Tx(a) · Rx(alpha),
// as SceneDHRobot draws it and the controllers compute it.
//
// The inverse kinematics is numeric (damped least squares), for a view that
// shows a robot reach a pose: not the controller's solver, and without its
// configurations (it finds the solution nearest to the seed).

/** The position limits of a joint, in rad */
export type DhJointLimit = { lower: number; upper: number }

const NO_ROTATION: Quat = { x: 0, y: 0, z: 0, w: 1 }
const X_AXIS: Vec3 = [1, 0, 0]
const Z_AXIS: Vec3 = [0, 0, 1]

function directionOf(dh: DHParameter): 1 | -1 {
  return dh.reverse_rotation_direction ? -1 : 1
}

/** One row of the DH chain as a pose */
function dhRowPose(dh: DHParameter, joint: number): PlainPose {
  const angle = (dh.theta ?? 0) + joint * directionOf(dh)
  const a = dh.a ?? 0
  return {
    position: [a * Math.cos(angle), a * Math.sin(angle), dh.d ?? 0],
    quaternion: multiplyQuaternions(
      quaternionOfAxisAngle(Z_AXIS, angle),
      quaternionOfAxisAngle(X_AXIS, dh.alpha ?? 0),
    ),
  }
}

/**
 * The frames of the DH chain in the DH start's frame: the DH start itself,
 * then the frame after each joint. The last one is the flange. A joint turns
 * about the Z axis of the frame before it.
 */
export function dhJointFrames(
  dhParameters: DHParameter[],
  joints: readonly number[],
): PlainPose[] {
  const frames: PlainPose[] = [{ position: [0, 0, 0], quaternion: NO_ROTATION }]
  dhParameters.forEach((dh, index) => {
    const previous = frames[index] as PlainPose
    frames.push(composePoses(previous, dhRowPose(dh, joints[index] ?? 0)))
  })
  return frames
}

/** The flange pose in the DH start's frame */
export function dhFlangePose(
  dhParameters: DHParameter[],
  joints: readonly number[],
): PlainPose {
  return lastOf(dhJointFrames(dhParameters, joints))
}

/** The last frame of the chain: the flange */
function lastOf(frames: PlainPose[]): PlainPose {
  return frames[frames.length - 1] as PlainPose
}

/** Options of {@link solveDhInverseKinematics} */
export type DhInverseKinematicsOptions = {
  dhParameters: DHParameter[]
  /** The flange pose to reach, in the DH start's frame (mm) */
  target: PlainPose
  /** The joints to start from: the result is the solution nearest to them */
  seed: readonly number[]
  /** The joints' position limits; the joints stay within them */
  limits?: readonly DhJointLimit[]
  maxIterations?: number
  /** The position error that counts as reached, in mm */
  positionTolerance?: number
  /** The orientation error that counts as reached, in rad */
  orientationTolerance?: number
}

/** The result of {@link solveDhInverseKinematics} */
export type DhInverseKinematicsResult = {
  /** The joints that reach the target, or reach nearest to it */
  joints: number[]
  /** Whether the target is reached within the tolerances */
  converged: boolean
  /** The distance of the flange to the target, in mm */
  positionError: number
  /** The angle between the flange and the target orientation, in rad */
  orientationError: number
}

// The damping of the least squares step. Positions are in m in the solver,
// so that 1 m and 1 rad weigh about the same.
const DAMPING = 0.05
// The largest change of a joint in one step, in rad
const MAX_STEP = 0.3

/** The error of the flange to the target: 3 positions in m, 3 rotations in rad */
function errorOf(flange: PlainPose, target: PlainPose): number[] {
  const { x, y, z, w } = flange.quaternion
  const rotation = rotationVectorOfQuaternion(
    multiplyQuaternions(target.quaternion, { x: -x, y: -y, z: -z, w }),
  )
  return [
    (target.position[0] - flange.position[0]) / 1000,
    (target.position[1] - flange.position[1]) / 1000,
    (target.position[2] - flange.position[2]) / 1000,
    ...rotation,
  ]
}

/** The geometric Jacobian of the flange, 6 rows (m, rad) by one column per joint */
function jacobianOf(
  dhParameters: DHParameter[],
  frames: PlainPose[],
): number[][] {
  const flange = lastOf(frames).position
  const rows: number[][] = [[], [], [], [], [], []]
  dhParameters.forEach((dh, index) => {
    const frame = frames[index] as PlainPose
    const axis = rotateVector(Z_AXIS, frame.quaternion).map(
      (value) => value * directionOf(dh),
    ) as Vec3
    const lever: Vec3 = [
      (flange[0] - frame.position[0]) / 1000,
      (flange[1] - frame.position[1]) / 1000,
      (flange[2] - frame.position[2]) / 1000,
    ]
    const linear = [
      axis[1] * lever[2] - axis[2] * lever[1],
      axis[2] * lever[0] - axis[0] * lever[2],
      axis[0] * lever[1] - axis[1] * lever[0],
    ]
    const column = [...linear, ...axis]
    column.forEach((value, row) => {
      rows[row]?.push(value)
    })
  })
  return rows
}

/** Solves `matrix · x = vector` (Gaussian elimination with partial pivoting) */
function solveLinear(matrix: number[][], vector: number[]): number[] {
  const size = vector.length
  const rows = matrix.map((row, index) => [...row, vector[index] ?? 0])
  for (let column = 0; column < size; column++) {
    let pivot = column
    for (let row = column + 1; row < size; row++) {
      if (
        Math.abs(rows[row]?.[column] ?? 0) >
        Math.abs(rows[pivot]?.[column] ?? 0)
      ) {
        pivot = row
      }
    }
    ;[rows[column], rows[pivot]] = [
      rows[pivot] as number[],
      rows[column] as number[],
    ]
    const pivotRow = rows[column] as number[]
    const pivotValue = pivotRow[column] ?? 0
    for (let row = column + 1; row < size; row++) {
      const current = rows[row] as number[]
      const factor = (current[column] ?? 0) / pivotValue
      for (let k = column; k <= size; k++) {
        current[k] = (current[k] ?? 0) - factor * (pivotRow[k] ?? 0)
      }
    }
  }
  const result = new Array<number>(size).fill(0)
  for (let row = size - 1; row >= 0; row--) {
    const current = rows[row] as number[]
    let sum = current[size] ?? 0
    for (let k = row + 1; k < size; k++) {
      sum -= (current[k] ?? 0) * (result[k] ?? 0)
    }
    result[row] = sum / (current[row] ?? 1)
  }
  return result
}

function clampToLimits(
  joints: number[],
  limits: readonly DhJointLimit[] | undefined,
): number[] {
  return joints.map((value, index) => {
    const limit = limits?.[index]
    return limit ? Math.min(limit.upper, Math.max(limit.lower, value)) : value
  })
}

function errorSizes(error: number[]) {
  return {
    positionError:
      Math.hypot(error[0] ?? 0, error[1] ?? 0, error[2] ?? 0) * 1000,
    orientationError: Math.hypot(error[3] ?? 0, error[4] ?? 0, error[5] ?? 0),
  }
}

/**
 * Finds the joints that bring the flange to a pose, starting from a seed:
 * damped least squares on the DH chain, with the joints kept within their
 * limits. Fast enough to run at each frame of a drag. A target out of reach
 * gives the joints of the nearest pose it found, with `converged: false`.
 */
export function solveDhInverseKinematics({
  dhParameters,
  target,
  seed,
  limits,
  maxIterations = 200,
  positionTolerance = 0.1,
  orientationTolerance = 1e-3,
}: DhInverseKinematicsOptions): DhInverseKinematicsResult {
  let joints = clampToLimits(
    dhParameters.map((_, index) => seed[index] ?? 0),
    limits,
  )
  let frames = dhJointFrames(dhParameters, joints)
  let error = errorOf(lastOf(frames), target)
  let sizes = errorSizes(error)

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    if (
      sizes.positionError <= positionTolerance &&
      sizes.orientationError <= orientationTolerance
    ) {
      return { joints, converged: true, ...sizes }
    }

    // dq = J^T (J J^T + lambda^2 I)^-1 e
    const jacobian = jacobianOf(dhParameters, frames)
    const squared = jacobian.map((rowA, i) =>
      jacobian.map(
        (rowB, j) =>
          rowA.reduce((sum, value, k) => sum + value * (rowB[k] ?? 0), 0) +
          (i === j ? DAMPING * DAMPING : 0),
      ),
    )
    const weights = solveLinear(squared, error)
    let step = joints.map((_, column) =>
      jacobian.reduce(
        (sum, row, rowIndex) =>
          sum + (row[column] ?? 0) * (weights[rowIndex] ?? 0),
        0,
      ),
    )
    const largest = Math.max(...step.map(Math.abs))
    if (largest > MAX_STEP) {
      step = step.map((value) => (value * MAX_STEP) / largest)
    }

    joints = clampToLimits(
      joints.map((value, index) => value + (step[index] ?? 0)),
      limits,
    )
    frames = dhJointFrames(dhParameters, joints)
    error = errorOf(lastOf(frames), target)
    sizes = errorSizes(error)
  }

  return {
    joints,
    converged:
      sizes.positionError <= positionTolerance &&
      sizes.orientationError <= orientationTolerance,
    ...sizes,
  }
}

import type { DHParameter } from "@wandelbots/nova-js/v2"
import { describe, expect, test } from "vitest"
import {
  dhFlangePose,
  dhJointFrames,
  solveDhInverseKinematics,
} from "./dhKinematics"
import {
  multiplyQuaternions,
  type PlainPose,
  quaternionOfAxisAngle,
  rotationVectorOfQuaternion,
  vectorLength,
} from "./poseMath"

const HALF_PI = Math.PI / 2

// GET /api/v2/motion-group-models/{model}/kinematic of NOVA (2026-12)
const FANUC_ARC_MATE_100ID: DHParameter[] = [
  { alpha: HALF_PI, theta: 0, a: 75, d: 0 },
  { alpha: 0, theta: HALF_PI, a: 640, d: 0 },
  { alpha: -HALF_PI, theta: 0, a: 195, d: 0 },
  { alpha: HALF_PI, theta: 0, a: 0, d: -700 },
  { alpha: -HALF_PI, theta: 0, a: 0, d: 0 },
  { alpha: Math.PI, theta: 0, a: 0, d: -75 },
]
const STAUBLI_TX2_90: DHParameter[] = [
  { alpha: -HALF_PI, theta: 0, a: 50, d: 0 },
  { alpha: 0, theta: -HALF_PI, a: 425, d: 0 },
  { alpha: HALF_PI, theta: HALF_PI, a: 0, d: 50 },
  { alpha: -HALF_PI, theta: 0, a: 0, d: 425 },
  { alpha: HALF_PI, theta: 0, a: 0, d: 0 },
  { alpha: 0, theta: 0, a: 0, d: 100 },
]
const KUKA_KR10_R1100_2: DHParameter[] = [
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
]

function expectPosition(pose: PlainPose, expected: number[], digits = 6) {
  pose.position.forEach((value, index) => {
    expect(value).toBeCloseTo(expected[index] ?? 0, digits)
  })
}

/** The angle between two orientations, in rad */
function angleBetween(a: PlainPose, b: PlainPose): number {
  const { x, y, z, w } = b.quaternion
  return vectorLength(
    rotationVectorOfQuaternion(
      multiplyQuaternions(a.quaternion, { x: -x, y: -y, z: -z, w }),
    ),
  )
}

describe("dhFlangePose", () => {
  test("gives the flange pose that the virtual FANUC controller reports at its home joints", () => {
    // The controller reports [775, 0, 760] mm, rotation vector [pi, 0, 0]
    const flange = dhFlangePose(FANUC_ARC_MATE_100ID, [0, 0, 0, 0, -HALF_PI, 0])
    expectPosition(flange, [775, 0, 760])
    expect(
      angleBetween(flange, {
        position: [0, 0, 0],
        quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
      }),
    ).toBeCloseTo(0, 6)
  })

  test("gives the flange pose that the virtual Stäubli controller reports at its home joints", () => {
    // The controller reports [475, 50, 325] mm
    const flange = dhFlangePose(STAUBLI_TX2_90, [0, 0, HALF_PI, 0, HALF_PI, 0])
    expectPosition(flange, [475, 50, 325])
  })

  test("turns a joint with a reversed rotation direction the other way", () => {
    const turned = dhFlangePose(KUKA_KR10_R1100_2, [
      0.3,
      -HALF_PI,
      HALF_PI,
      0,
      HALF_PI,
      0,
    ])
    const straight = dhFlangePose(KUKA_KR10_R1100_2, [
      0,
      -HALF_PI,
      HALF_PI,
      0,
      HALF_PI,
      0,
    ])
    // Joint 1 of the KUKA turns clockwise about Z for a positive value
    const angle = Math.atan2(turned.position[1], turned.position[0])
    expect(angle).toBeCloseTo(-0.3, 6)
    expect(Math.hypot(turned.position[0], turned.position[1])).toBeCloseTo(
      Math.hypot(straight.position[0], straight.position[1]),
      6,
    )
  })
})

describe("dhJointFrames", () => {
  test("starts at the start of the DH chain and ends at the flange", () => {
    const joints = [0.1, -0.2, 0.3, 0.4, -0.5, 0.6]
    const frames = dhJointFrames(FANUC_ARC_MATE_100ID, joints)
    expect(frames).toHaveLength(7)
    expectPosition(frames[0] as PlainPose, [0, 0, 0])
    expect(frames[6]).toEqual(dhFlangePose(FANUC_ARC_MATE_100ID, joints))
  })
})

describe("solveDhInverseKinematics", () => {
  const LIMITS = [
    { lower: -2.96, upper: 2.96 },
    { lower: -2.5, upper: 1.57 },
    { lower: -1.57, upper: 3.86 },
    { lower: -3.31, upper: 3.31 },
    { lower: -2.44, upper: 2.44 },
    { lower: -4.71, upper: 4.71 },
  ]

  test.each([
    [0.4, 0.2, -0.3, 0.5, -1.2, 0.3],
    [-1.1, -0.4, 0.6, -0.8, -0.7, 1.4],
    [2.0, 0.5, 0.1, 1.2, -1.5, -2.0],
  ])("finds joints that reach a reachable flange pose (%#)", (...joints) => {
    const target = dhFlangePose(FANUC_ARC_MATE_100ID, joints)
    // Start near the answer, as a robot that follows a dragged target does
    const seed = joints.map(
      (value, index) => value + (index % 2 ? 0.25 : -0.25),
    )
    const result = solveDhInverseKinematics({
      dhParameters: FANUC_ARC_MATE_100ID,
      target,
      seed,
      limits: LIMITS,
    })

    expect(result.converged).toBe(true)
    const reached = dhFlangePose(FANUC_ARC_MATE_100ID, result.joints)
    expectPosition(reached, [...target.position], 1)
    expect(angleBetween(reached, target)).toBeLessThan(1e-3)
  })

  test("keeps the joints within their limits", () => {
    const target = dhFlangePose(
      FANUC_ARC_MATE_100ID,
      [0.4, 0.2, -0.3, 0.5, -1.2, 0.3],
    )
    const result = solveDhInverseKinematics({
      dhParameters: FANUC_ARC_MATE_100ID,
      target,
      seed: [0, 0, 0, 0, -HALF_PI, 0],
      limits: LIMITS,
    })
    result.joints.forEach((value, index) => {
      expect(value).toBeGreaterThanOrEqual(LIMITS[index]?.lower ?? 0)
      expect(value).toBeLessThanOrEqual(LIMITS[index]?.upper ?? 0)
    })
  })

  test("says when a pose is out of reach, with the joints of the nearest pose", () => {
    const target: PlainPose = {
      position: [5000, 0, 0],
      quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
    }
    const result = solveDhInverseKinematics({
      dhParameters: FANUC_ARC_MATE_100ID,
      target,
      seed: [0, 0, 0, 0, -HALF_PI, 0],
      limits: LIMITS,
    })
    expect(result.converged).toBe(false)
    expect(result.positionError).toBeGreaterThan(3000)
    expect(result.joints).toHaveLength(6)
  })
})

import { describe, expect, it } from "vitest"
import type { OrientationFormat } from "../currentPoseBar/orientationFormat"
import { isAtPose } from "./atPose"
import {
  jointsToText,
  parseJointsText,
  parsePoseText,
  parseTargetText,
  poseToText,
} from "./poseText"
import type { RobotControlPose } from "./robotControlTypes"

// The same rules as robot-pad's typed target pose (unit/poseParsing.test.ts),
// so a pose copied in one app parses the same in the other

describe("poseToText", () => {
  it("writes a pose as robot-pad's copy button does: mm to 0.1, rad to 0.0001", () => {
    expect(
      poseToText({
        position: [539.94, 0, 895],
        orientation: [-2.34567, -0.04, 0.8],
      }),
    ).toBe("(539.9, 0, 895, -2.3457, -0.04, 0.8)")
  })

  it("writes 0 for what a NOVA pose leaves out", () => {
    expect(poseToText({ position: [1, 2, 3] })).toBe("(1, 2, 3, 0, 0, 0)")
  })

  it("rounds to the precision asked for", () => {
    expect(
      poseToText(
        { position: [1.234, 0, 0], orientation: [0.123456, 0, 0] },
        { positionPrecision: 2, rotationPrecision: 2 },
      ),
    ).toBe("(1.23, 0, 0, 0.12, 0, 0)")
  })
})

// The pose of the Figma design of the pose bar, as Figma shows it in each
// format of the orientation
describe("a pose as text in an orientation format", () => {
  const POSE = {
    position: [-328.2, -607.5, 339.2] as [number, number, number],
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: Figma's Rx, not ln(10)
    orientation: [-2.303, -2.492, -2.181] as [number, number, number],
  }
  const format = (change: Partial<OrientationFormat>): OrientationFormat => ({
    type: "rotationVector",
    angleUnit: "rad",
    eulerConvention: "EULER_ANGLES_EXTRINSIC_XYZ",
    ...change,
  })
  const FORMATS: [string, OrientationFormat, string][] = [
    [
      "a rotation vector in rad",
      format({}),
      "(-328.2, -607.5, 339.2, -2.303, -2.492, -2.181)",
    ],
    [
      "a rotation vector in degrees",
      format({ angleUnit: "deg" }),
      "(-328.2, -607.5, 339.2, -131.95, -142.78, -124.96)",
    ],
    [
      "Euler angles in rad",
      format({ type: "eulerAngles" }),
      "(-328.2, -607.5, 339.2, 1.7233, -0.0216, 1.6681)",
    ],
    [
      "Euler angles in degrees",
      format({ type: "eulerAngles", angleUnit: "deg" }),
      "(-328.2, -607.5, 339.2, 98.74, -1.24, 95.58)",
    ],
    [
      "a quaternion",
      format({ type: "quaternion" }),
      "(-328.2, -607.5, 339.2, -0.5151, -0.5574, -0.4878, -0.4314)",
    ],
  ]

  it.each(FORMATS)("writes and reads %s", (_, orientationFormat, text) => {
    expect(poseToText(POSE, { format: orientationFormat })).toBe(text)

    const pose = parsePoseText(text, orientationFormat)
    expect(pose?.position).toEqual(POSE.position)
    // The same rotation: a turn beyond π comes back as the shorter one
    expect(isAtPose(pose, POSE)).toBe(true)
  })

  it("reads another convention's angles as another rotation", () => {
    const text = "(0, 0, 0, 90, 0, 90)"
    const read = (eulerConvention: OrientationFormat["eulerConvention"]) =>
      parsePoseText(
        text,
        format({ type: "eulerAngles", angleUnit: "deg", eulerConvention }),
      )

    const extrinsic = read("EULER_ANGLES_EXTRINSIC_XYZ")
    const intrinsic = read("EULER_ANGLES_INTRINSIC_XYZ")
    expect(extrinsic).not.toBeNull()
    expect(isAtPose(extrinsic, intrinsic as RobotControlPose)).toBe(false)
  })

  it("takes a quaternion with 4 values only, and no other format with 4", () => {
    const quaternion = format({ type: "quaternion" })
    expect(parsePoseText("(1, 2, 3, 0, 0, 0)", quaternion)).toBeNull()
    expect(parsePoseText("(1, 2, 3, 0, 0, 0, 1)", format({}))).toBeNull()
    expect(
      parsePoseText("(1, 2, 3, 0, 0, 0, 1)", format({ type: "eulerAngles" })),
    ).toBeNull()
  })

  it("takes a quaternion that was rounded, and rejects one that is no rotation", () => {
    const quaternion = format({ type: "quaternion" })
    const quarterTurn = parsePoseText("(1, 2, 3, 0, 0, 0.7, 0.7)", quaternion)
    expect(quarterTurn?.orientation[2]).toBeCloseTo(Math.PI / 2)

    expect(parsePoseText("(1, 2, 3, 0, 0, 0, 0)", quaternion)).toBeNull()
    expect(parsePoseText("(1, 2, 3, 0, 0, 90, 0)", quaternion)).toBeNull()
  })
})

// Ported from RobotPad (unit/poseParsing.test.ts, parseJointPoseInput)
describe("jointsToText and parseJointsText", () => {
  it("parses what jointsToText writes", () => {
    const text = jointsToText([1.2215, -0.5, 0.0002, -1.5708, 0.75, 3.1])

    expect(text).toBe("[1.2215, -0.5, 0.0002, -1.5708, 0.75, 3.1]")
    expect(parseJointsText(text, 6)).toEqual([
      1.2215, -0.5, 0.0002, -1.5708, 0.75, 3.1,
    ])
  })

  it("accepts values without brackets", () => {
    expect(parseJointsText("1, 2, 3, 4, 5, 6", 6)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it("respects the expected joint count", () => {
    expect(parseJointsText("[1, 2, 3, 4]", 4)).toEqual([1, 2, 3, 4])
    expect(parseJointsText("[1, 2, 3, 4]", 6)).toBeNull()
    expect(parseJointsText("[1, 2, 3, 4, 5, 6]", 4)).toBeNull()
  })

  it("rejects the cartesian bracket style", () => {
    expect(parseJointsText("(1, 2, 3, 4, 5, 6)", 6)).toBeNull()
  })

  it("rejects malformed input", () => {
    expect(parseJointsText("[1, 2 3, 4, 5, 6]", 6)).toBeNull()
    expect(parseJointsText("[1, 2, x, 4, 5, 6]", 6)).toBeNull()
    expect(parseJointsText("", 6)).toBeNull()
  })
})

describe("parsePoseText", () => {
  it("parses what poseToText writes", () => {
    const pose = {
      position: [-221.9, -607.5, -139.2] as [number, number, number],
      orientation: [-2.3032, -2.4923, -2.6396] as [number, number, number],
    }

    expect(parsePoseText(poseToText(pose))).toEqual(pose)
  })

  it("accepts values without parentheses", () => {
    expect(parsePoseText("1, 2, 3, 0.1, 0.2, 0.3")).toEqual({
      position: [1, 2, 3],
      orientation: [0.1, 0.2, 0.3],
    })
  })

  it("tolerates irregular whitespace", () => {
    expect(parsePoseText("  ( 1,2 ,  3,0.1,0.2,0.3 )  ")).toEqual({
      position: [1, 2, 3],
      orientation: [0.1, 0.2, 0.3],
    })
  })

  it("accepts scientific notation and leading plus signs", () => {
    expect(parsePoseText("(1e2, +2, -3.5, 0, 0, 1.2e-4)")).toEqual({
      position: [100, 2, -3.5],
      orientation: [0, 0, 0.00012],
    })
  })

  it("rejects a forgotten comma between values", () => {
    expect(
      parsePoseText("(-110, -400, -120 -2.3032, -2.4923, -2.6396)"),
    ).toBeNull()
  })

  it("rejects wrong value counts", () => {
    expect(parsePoseText("(1, 2, 3)")).toBeNull()
    expect(parsePoseText("(1, 2, 3, 4, 5, 6, 7)")).toBeNull()
  })

  it("rejects non-numeric input", () => {
    expect(parsePoseText("(1, 2, three, 4, 5, 6)")).toBeNull()
    expect(parsePoseText("(1, 2, NaN, 4, 5, 6)")).toBeNull()
    expect(parsePoseText("(1, 2, Infinity, 4, 5, 6)")).toBeNull()
  })

  it("rejects a long run of digits at once", () => {
    // A pasted blob: checking one value must not go over its digits again
    // and again (seconds for 50,000 of them)
    const started = performance.now()
    expect(parsePoseText(`${"1".repeat(50_000)}x, 0, 0, 0, 0, 0`)).toBeNull()
    expect(performance.now() - started).toBeLessThan(500)
  })

  it("rejects empty entries and trailing commas", () => {
    expect(parsePoseText("(1, 2, , 4, 5, 6)")).toBeNull()
    expect(parsePoseText("(1, 2, 3, 4, 5, 6,)")).toBeNull()
  })

  it("rejects unbalanced parentheses", () => {
    expect(parsePoseText("(1, 2, 3, 4, 5, 6")).toBeNull()
    expect(parsePoseText("1, 2, 3, 4, 5, 6)")).toBeNull()
  })

  it("rejects the joint bracket style", () => {
    expect(parsePoseText("[1, 2, 3, 4, 5, 6]")).toBeNull()
  })

  it("rejects empty input", () => {
    expect(parsePoseText("")).toBeNull()
    expect(parsePoseText("()")).toBeNull()
    expect(parsePoseText("   ")).toBeNull()
  })
})

describe("parseTargetText", () => {
  it("reads a TCP pose in the format, and joint values in rad whatever the format", () => {
    const format: OrientationFormat = {
      type: "rotationVector",
      angleUnit: "deg",
      eulerConvention: "EULER_ANGLES_EXTRINSIC_XYZ",
    }
    const options = { poses: true, jointCount: 6, format }

    const pose = parseTargetText("(1, 2, 3, 0, 0, 180)", options)
    expect((pose as RobotControlPose).orientation[2]).toBeCloseTo(Math.PI)
    expect(parseTargetText("[1, 2, 3, 0, 0, 1.5]", options)).toEqual({
      joints: [1, 2, 3, 0, 0, 1.5],
    })
  })

  // A robot with six joints that takes TCP poses
  const arm = { poses: true, jointCount: 6 }
  // A linear axis: no inverse solver, so no TCP poses
  const axis = { poses: false, jointCount: 1 }

  it("tells a TCP pose from joint values by the brackets", () => {
    expect(parseTargetText("(1, 2, 3, 0.1, 0.2, 0.3)", arm)).toEqual({
      position: [1, 2, 3],
      orientation: [0.1, 0.2, 0.3],
    })
    expect(parseTargetText("[1, 2, 3, 0.1, 0.2, 0.3]", arm)).toEqual({
      joints: [1, 2, 3, 0.1, 0.2, 0.3],
    })
    expect(parseTargetText("  [ 1,2 ,3,4,5,6 ]  ", arm)).toEqual({
      joints: [1, 2, 3, 4, 5, 6],
    })
  })

  it("reads numbers without brackets as what the field shows: a TCP pose, or joint values for a robot without TCP poses", () => {
    expect(parseTargetText("1, 2, 3, 0.1, 0.2, 0.3", arm)).toEqual({
      position: [1, 2, 3],
      orientation: [0.1, 0.2, 0.3],
    })
    expect(parseTargetText("250.5", axis)).toEqual({ joints: [250.5] })
    expect(parseTargetText("[250.5]", axis)).toEqual({ joints: [250.5] })
  })

  it("takes joint values only with the robot's number of joints", () => {
    expect(parseTargetText("[1, 2, 3]", arm)).toBeNull()
    expect(parseTargetText("[1, 2, 3, 4, 5, 6, 7]", arm)).toBeNull()
    expect(parseTargetText("[1, 2]", axis)).toBeNull()
    // The app gives no joints: their number is not known
    expect(
      parseTargetText("[1, 2, 3, 4, 5, 6]", { poses: true, jointCount: null }),
    ).toBeNull()
  })

  it("takes no TCP pose for a robot without TCP poses", () => {
    const turntable = { poses: false, jointCount: 6 }
    expect(parseTargetText("(1, 2, 3, 0.1, 0.2, 0.3)", turntable)).toBeNull()
  })

  it("rejects what is neither", () => {
    expect(parseTargetText("", arm)).toBeNull()
    expect(parseTargetText("[1, 2, 3, 4, 5, 6)", arm)).toBeNull()
    expect(parseTargetText("(1, 2, 3, 4, 5, 6]", arm)).toBeNull()
    expect(parseTargetText("[1, 2, x, 4, 5, 6]", arm)).toBeNull()
  })
})

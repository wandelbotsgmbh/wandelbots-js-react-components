/**
 * The orientation of a pose in the format the user chose, and back. The
 * poses of NOVA and of the library have a rotation vector in rad. No React
 * here: `/session` keeps the format and loads this.
 */

import { rotationVectorOfQuaternion } from "../../lib/poseMath"
import {
  EULER_CONVENTIONS,
  type EulerConvention,
  eulerToQuaternion,
  quaternionToEuler,
  rotationVectorToQuaternion,
} from "./orientation"

/** How the pose bar and the Move to tab show the orientation of a pose */
export type OrientationFormat = {
  type: "rotationVector" | "eulerAngles" | "quaternion"
  /** The unit of a rotation vector and of Euler angles */
  angleUnit: "rad" | "deg"
  /** The convention of Euler angles; kept while another type is shown */
  eulerConvention: EulerConvention
}

/** Rotation vector in rad, Figma's default; Euler angles as Figma's, extrinsic XYZ */
export const DEFAULT_ORIENTATION_FORMAT: OrientationFormat = {
  type: "rotationVector",
  angleUnit: "rad",
  eulerConvention: "EULER_ANGLES_EXTRINSIC_XYZ",
}

/** Whether `value`, e.g. from a storage, is a format that the library knows */
export function isOrientationFormat(
  value: unknown,
): value is OrientationFormat {
  const format = value as Partial<OrientationFormat> | null | undefined
  return (
    ["rotationVector", "eulerAngles", "quaternion"].includes(
      format?.type ?? "",
    ) &&
    ["rad", "deg"].includes(format?.angleUnit ?? "") &&
    EULER_CONVENTIONS.some((known) => known === format?.eulerConvention)
  )
}

/**
 * How far from 1 the length of a typed quaternion may be: it is then one
 * whose values were rounded, to one decimal at worst (0, 0, 0.7, 0.7)
 */
const QUATERNION_LENGTH_TOLERANCE = 0.1

const DEGREES_PER_RADIAN = 180 / Math.PI

/**
 * The numbers of an orientation (a rotation vector in rad) in the format:
 * three angles in its unit, or the quaternion x, y, z, w
 */
export function orientationInFormat(
  rotationVector: [number, number, number],
  { type, angleUnit, eulerConvention }: OrientationFormat,
): number[] {
  if (type === "quaternion") return rotationVectorToQuaternion(rotationVector)
  const angles =
    type === "eulerAngles"
      ? quaternionToEuler(
          rotationVectorToQuaternion(rotationVector),
          eulerConvention,
        )
      : rotationVector
  return angleUnit === "deg"
    ? angles.map((angle) => angle * DEGREES_PER_RADIAN)
    : [...angles]
}

/**
 * The rotation vector in rad of an orientation in the format, or null if
 * `values` are none: not three angles, or not the four values of a
 * quaternion of length 1
 */
export function orientationFromFormat(
  values: readonly number[],
  { type, angleUnit, eulerConvention }: OrientationFormat,
): [number, number, number] | null {
  if (type === "quaternion") {
    if (values.length !== 4) return null
    const length = Math.hypot(...values)
    if (Math.abs(length - 1) > QUATERNION_LENGTH_TOLERANCE) return null
    const [x, y, z, w] = values.map((value) => value / length) as [
      number,
      number,
      number,
      number,
    ]
    return rotationVectorOfQuaternion({ x, y, z, w })
  }

  if (values.length !== 3) return null
  const angles = (
    angleUnit === "deg"
      ? values.map((value) => value / DEGREES_PER_RADIAN)
      : [...values]
  ) as [number, number, number]
  if (type === "rotationVector") return angles
  const [x, y, z, w] = eulerToQuaternion(angles, eulerConvention)
  return rotationVectorOfQuaternion({ x, y, z, w })
}

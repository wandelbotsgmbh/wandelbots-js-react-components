import type { JogMotion, RobotControlAngleUnit } from "./robotControlTypes"

/** Radians as degrees */
export function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI
}

/** Degrees as radians */
export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/**
 * A value of a motion as the panel shows it: NOVA gives translations in mm
 * (or mm/s) and rotations in rad (or rad/s); the panel shows degrees
 */
export function shownValue(motion: JogMotion, value: number): number {
  return motion === "rotate" ? toDegrees(value) : value
}

/** The inverse of {@link shownValue}: a shown value in NOVA's units */
export function novaValue(motion: JogMotion, shown: number): number {
  return motion === "rotate" ? toRadians(shown) : shown
}

/** A step size as shown, e.g. "5 mm" or "2.5°": at most two decimals */
export function formatStep(motion: JogMotion, distance: number): string {
  const shown = String(Number(shownValue(motion, distance).toFixed(2)))
  return motion === "rotate" ? `${shown}°` : `${shown} mm`
}

/**
 * A velocity as the panel shows it, in mm/s, °/s or (with `angleUnit`
 * "rad") rad/s, to two decimals. That also takes away what rad/s in °/s is
 * off by: 60 °/s as rad/s and back is 59.99999999999999.
 */
export function shownVelocity(
  motion: JogMotion,
  velocity: number,
  angleUnit: RobotControlAngleUnit = "deg",
): number {
  const shown = angleUnit === "rad" ? velocity : shownValue(motion, velocity)
  return Number(shown.toFixed(2))
}

/** The inverse of {@link shownVelocity}: a shown velocity in NOVA's units */
export function novaVelocity(
  motion: JogMotion,
  shown: number,
  angleUnit: RobotControlAngleUnit = "deg",
): number {
  return angleUnit === "rad" ? shown : novaValue(motion, shown)
}

/** The unit of a shown velocity */
export function velocityUnit(
  motion: JogMotion,
  angleUnit: RobotControlAngleUnit = "deg",
): string {
  if (motion === "translate") return "mm/s"
  return angleUnit === "rad" ? "rad/s" : "°/s"
}

/** A shown velocity with its unit, e.g. "125 mm/s", "10°/s" or "0.17 rad/s" */
export function formatVelocity(
  motion: JogMotion,
  shown: number,
  angleUnit: RobotControlAngleUnit = "deg",
): string {
  const unit = velocityUnit(motion, angleUnit)
  return unit === "°/s" ? `${shown}°/s` : `${shown} ${unit}`
}

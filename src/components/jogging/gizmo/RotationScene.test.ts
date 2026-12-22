import { Euler, Quaternion } from "three"
import { describe, expect, it } from "vitest"
import { gizmoAxisColors } from "../joggingColors"
import { arcShapes } from "./RotationScene"

const look = { radius: 80, lit: null, disabled: false }
const DOT = "#c4c8d0"

/** How far right of the center the points of a line are on screen, px */
const rightOfCenter = (d: string) =>
  d
    .slice(1)
    .split("L")
    .map((point) => Number(point.split(" ")[0]))

describe("the rotation gizmo's drawing", () => {
  it("cuts an arc at the center's depth, and draws the part behind under the center dot", () => {
    // Turned about Y: the right half of the Z circle is behind the center, so
    // both of its arcs cross its depth
    const turned = new Quaternion().setFromEuler(new Euler(0, Math.PI / 3, 0))
    const shapes = arcShapes(turned, look)
    const dot = shapes.findIndex((shape) => shape.color === DOT)
    const lines = (from: number, to: number) =>
      shapes
        .slice(from, to)
        .filter((shape) => shape.width && shape.color === gizmoAxisColors.z)

    const behind = lines(0, dot)
    const before = lines(dot + 1, shapes.length)
    expect(behind).toHaveLength(2)
    expect(before).toHaveLength(2)
    for (const { d } of behind) {
      expect(Math.min(...rightOfCenter(d))).toBeGreaterThanOrEqual(0)
    }
    for (const { d } of before) {
      expect(Math.max(...rightOfCenter(d))).toBeLessThanOrEqual(0)
    }
  })

  it.each([
    ["facing an axis, two circles edge on", [0, 0, 0]],
    ["a quarter turn about X", [Math.PI / 2, 0, 0]],
    ["a quarter turn about Y", [0, Math.PI / 2, 0]],
    ["at an angle", [0.4, -1.1, 2.3]],
  ])("gives SVG paths of numbers only, %s", (_, [x, y, z]) => {
    const turned = new Quaternion().setFromEuler(new Euler(x, y, z))

    for (const { d } of arcShapes(turned, look)) {
      expect(d).not.toMatch(/NaN|Infinity|undefined/)
    }
  })
})

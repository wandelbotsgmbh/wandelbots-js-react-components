import { Euler, Quaternion } from "three"
import { describe, expect, it } from "vitest"
import { gizmoAxisColors } from "../joggingColors"
import { arrowShapes } from "./TranslationScene"

const look = { radius: 80, lit: null, disabled: false }
/** The camera looks along −Z: X to the right, Y up, Z at the viewer */
const FACING_Z = new Quaternion()
const DOT = "#c4c8d0"

describe("the translation gizmo's drawing", () => {
  it("draws the arrow that points away under the center dot, and the one at the viewer over it", () => {
    const colors = arrowShapes(FACING_Z, look).map((shape) => shape.color)
    const dot = colors.indexOf(DOT)

    expect(colors.indexOf(gizmoAxisColors.z)).toBeLessThan(dot)
    expect(colors.lastIndexOf(gizmoAxisColors.z)).toBeGreaterThan(dot)
  })

  it("draws an arrow seen end on as its arrowhead alone", () => {
    const [away] = arrowShapes(FACING_Z, look)

    expect(away.color).toBe(gizmoAxisColors.z)
    // A round base, with no shaft and no sides to a tip
    expect(away.d).not.toContain("L")
  })

  it.each([
    ["facing an axis", [0, 0, 0]],
    ["a quarter turn about X", [Math.PI / 2, 0, 0]],
    ["a quarter turn about Y", [0, Math.PI / 2, 0]],
    ["at an angle", [0.4, -1.1, 2.3]],
  ])("gives SVG paths of numbers only, %s", (_, [x, y, z]) => {
    const turned = new Quaternion().setFromEuler(new Euler(x, y, z))

    for (const { d } of arrowShapes(turned, look)) {
      expect(d).not.toMatch(/NaN|Infinity|undefined/)
    }
  })

  it("keeps the lit arrow alone solid while disabled", () => {
    const shapes = arrowShapes(FACING_Z, {
      ...look,
      lit: { axis: "x", direction: "+" },
      disabled: true,
    })

    const solid = shapes.filter(
      (shape) => shape.color !== DOT && shape.opacity === 1,
    )
    expect(solid.map((shape) => shape.color)).toEqual([gizmoAxisColors.x])
  })
})

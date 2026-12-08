import { Quaternion } from "three"
import { describe, expect, it } from "vitest"
import { JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import { arcOf } from "./__fixtures__/helpers"
import { expectInEveryView } from "./__fixtures__/views"
import { ARC_PLANE, ARC_RADIUS, arcHead, projectJogArcs } from "./arcs"
import { onScreen, UNIT_VECTOR } from "./gizmoView"

describe("projectJogArcs", () => {
  it("draws each axis's arcs on a circle about it: seen along Z, Z's circle is round and X's and Y's are lines", () => {
    const arcs = projectJogArcs(new Quaternion())

    for (const name of ["z+", "z-"]) {
      const arc = arcOf(arcs, name)
      expect(arc.openness).toBeCloseTo(1)
      for (const p of arc.points) {
        expect(Math.hypot(p.x, p.y)).toBeCloseTo(ARC_RADIUS)
        expect(p.depth).toBeCloseTo(0)
      }
    }
    for (const name of ["x+", "x-"]) {
      const arc = arcOf(arcs, name)
      expect(arc.openness).toBeCloseTo(0)
      for (const p of arc.points) expect(p.x).toBeCloseTo(0)
    }
  })
})

describe("arcHead", () => {
  it("points each arrowhead the way its rotation (right-hand rule) moves it on screen, whichever way the camera looks", () => {
    const step = 1e-4
    expectInEveryView(function* (q, view) {
      for (const axis of JOG_AXES) {
        for (const direction of JOG_DIRECTIONS) {
          // The arrowhead as the scene draws it, in its circle's plane
          const { position, tangent } = arcHead(direction)
          const point = position.applyQuaternion(ARC_PLANE[axis])
          const drawn = onScreen(
            tangent.applyQuaternion(ARC_PLANE[axis]).applyQuaternion(q),
          )
          // Where its point goes, turned a little about the axis the way
          // the handle turns
          const turn = new Quaternion().setFromAxisAngle(
            UNIT_VECTOR[axis],
            direction === "+" ? step : -step,
          )
          const from = onScreen(point.clone().applyQuaternion(q))
          const to = onScreen(point.applyQuaternion(turn).applyQuaternion(q))
          const dx = to.x - from.x
          const dy = to.y - from.y
          const moved = Math.hypot(dx, dy)
          // Moving (almost) straight at the viewer: no way on screen to check
          if (moved < 0.05 * step) continue
          const agreement =
            (dx * drawn.x + dy * drawn.y) / moved / Math.hypot(drawn.x, drawn.y)
          if (agreement < Math.cos((0.5 * Math.PI) / 180)) {
            yield `${axis}${direction} at ${view}`
          }
        }
      }
    })
  })
})

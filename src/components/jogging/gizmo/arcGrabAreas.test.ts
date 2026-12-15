import { Quaternion } from "three"
import { describe, expect, it } from "vitest"
import { about, arcName } from "./__fixtures__/helpers"
import { expectInEveryView, seenFrom } from "./__fixtures__/views"
import {
  arcGrabAreasOf,
  type JogArcGrabArea,
  type JogArcGrabSizes,
  nearestOn,
} from "./arcGrabAreas"
import {
  ARC_RADIUS,
  arcAngles,
  type ProjectedJogArc,
  projectJogArcs,
} from "./arcs"
import { gizmoGrabSizes, gizmoRadiusPx } from "./gizmoShared"

describe("arcGrabAreasOf", () => {
  const sizes: JogArcGrabSizes = {
    radiusPx: 100,
    gripPx: 30,
    beyondTipPx: 8,
    headLength: 0.26,
  }

  function layoutOf(q: Quaternion, measures = sizes, samples?: number) {
    const arcs = projectJogArcs(q, samples)
    const areas = arcGrabAreasOf(arcs, measures)
    return {
      arcs,
      areas,
      area: (name: string) => areas[arcs.findIndex((a) => arcName(a) === name)],
      // The arrowheads, in px, where the buttons on them sit
      heads: arcs.map(({ head }) => ({
        x: head.x * measures.radiusPx,
        y: head.y * measures.radiusPx,
      })),
    }
  }

  /** Whether (x, y) lies in `polygon`, by the nonzero rule of CSS */
  function inPolygon(
    polygon: { x: number; y: number }[],
    x: number,
    y: number,
  ) {
    let winding = 0
    for (const [i, a] of polygon.entries()) {
      const b = polygon[(i + 1) % polygon.length]
      const side = (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)
      if (a.y <= y && b.y > y && side > 0) winding++
      else if (a.y > y && b.y <= y && side < 0) winding--
    }
    return winding !== 0
  }

  /** Whether (x, y) lies in a half of the band of `area`, which take the presses */
  const inBand = (area: JogArcGrabArea, x: number, y: number) =>
    area.halves.some(({ polygon }) => inPolygon(polygon, x, y))

  /**
   * The handle a press at (x, y) px from the center reaches, as the browser
   * picks among the bands and arrowhead circles laid over the gizmo: the
   * highest layer wins
   */
  function pressAt(
    { arcs, areas, heads }: ReturnType<typeof layoutOf>,
    x: number,
    y: number,
    measures = sizes,
  ) {
    let reached: string | null = null
    let layer = Number.NEGATIVE_INFINITY
    areas.forEach((area, i) => {
      if (!area) return
      const onHead =
        Math.hypot(x - heads[i].x, y - heads[i].y) <= measures.gripPx / 2
      if (onHead && area.headLayer > layer) {
        reached = arcName(arcs[i])
        layer = area.headLayer
      }
      for (const half of area.halves) {
        if (half.layer > layer && inPolygon(half.polygon, x, y)) {
          reached = arcName(arcs[i])
          layer = half.layer
        }
      }
    })
    return reached
  }

  /** Distance from (x, y) to the line through an arc's points, in px */
  const distanceToArc = (arc: ProjectedJogArc, x: number, y: number, px = 1) =>
    nearestOn(
      arc.points.map((p) => ({ ...p, x: p.x * px, y: p.y * px })),
      x,
      y,
    ).distance

  /** The measures of a gizmo of the default size */
  const DEFAULT_SIZES = gizmoGrabSizes(200, gizmoRadiusPx(200, "rotate"))

  it("lays a band a grip wide along the arc, with room past both ends as the translation bars have past their tips", () => {
    // Seen along Z, Z's circle is round: a point at `angle` on it lies at
    // (cos, -sin) times its radius on screen
    const area = layoutOf(new Quaternion()).area("z+")
    if (!area) throw new Error("no grab area")
    const r = ARC_RADIUS * sizes.radiusPx
    const at = (angle: number, radius = r): [number, number] => [
      Math.cos(angle) * radius,
      -Math.sin(angle) * radius,
    ]
    const { start, end } = arcAngles("+")
    const middle = (start + end) / 2

    expect(inBand(area, ...at(middle))).toBe(true)
    expect(inBand(area, ...at(middle, r + 13))).toBe(true)
    expect(inBand(area, ...at(middle, r - 13))).toBe(true)
    expect(inBand(area, ...at(middle, r + 17))).toBe(false)
    expect(inBand(area, ...at(middle, r - 17))).toBe(false)
    // 8 px of room before the start of the arc, with a round end: its corner
    // lies outside
    expect(inBand(area, ...at(start - 4 / r))).toBe(true)
    expect(inBand(area, ...at(start - 12 / r))).toBe(false)
    expect(inBand(area, ...at(start - 8 / r, r + 13))).toBe(false)
    // 8 px of room past the tip of the arrowhead, which sits at the end of a
    // + arc and reaches 13 px past its center (half its length)
    const [hx, hy] = at(end)
    // The way the arrowhead points: along the circle, counterclockwise
    const [dx, dy] = [-Math.sin(end), -Math.cos(end)]
    expect(inBand(area, hx + dx * 18, hy + dy * 18)).toBe(true)
    expect(inBand(area, hx + dx * 25, hy + dy * 25)).toBe(false)
  })

  it("shows the whole band where its halves take presses, so a highlight covers it once", () => {
    const area = layoutOf(seenFrom(30, 25)).area("z+")
    if (!area) throw new Error("no grab area")
    const { band, halves } = area

    for (let x = -100; x <= 100; x += 4) {
      for (let y = -100; y <= 100; y += 4) {
        const inHalf = halves.some(({ polygon }) => inPolygon(polygon, x, y))
        expect(inPolygon(band, x, y)).toBe(inHalf)
      }
    }
  })

  it("gives an axis seen edge on no grab areas: which way its arcs turn cannot be seen", () => {
    const { area } = layoutOf(new Quaternion())

    for (const name of ["x+", "x-", "y+", "y-"]) {
      expect(area(name)).toBeNull()
    }
    expect(area("z+")).not.toBeNull()
    expect(area("z-")).not.toBeNull()
  })

  it("grabs an axis's arcs again once its circle is open enough to tell its two sides apart", () => {
    // X turned toward the viewer, so its circle opens: by 7° its two sides
    // are still within a grip of each other, by 15° they are not
    expect(layoutOf(about([0, 1, 0], -7)).area("x+")).toBeNull()
    expect(layoutOf(about([0, 1, 0], -15)).area("x+")).not.toBeNull()
  })

  it("turns the handle whose arrowhead is pressed, also where another arc passes over it, whichever way the camera looks", () => {
    const { radiusPx, gripPx } = DEFAULT_SIZES
    let covered = 0
    expectInEveryView(function* (q, view) {
      const layout = layoutOf(q, DEFAULT_SIZES)
      const others = (i: number) =>
        layout.areas.flatMap((other, j) => (other && j !== i ? [j] : []))
      for (const [i, area] of layout.areas.entries()) {
        if (!area) continue
        const { x, y } = layout.heads[i]
        // Two arrowheads drawn over each other: the nearer one takes it
        const near = (j: number) => {
          const head = layout.heads[j]
          return Math.hypot(head.x - x, head.y - y) < gripPx
        }
        if (others(i).some(near)) continue
        const underArc = (j: number) =>
          distanceToArc(layout.arcs[j], x, y, radiusPx) < gripPx / 2
        if (others(i).some(underArc)) covered++
        const reached = pressAt(layout, x, y, DEFAULT_SIZES)
        const name = arcName(layout.arcs[i])
        if (reached !== name) yield `${name} at ${view} turns ${reached}`
      }
    })

    // The sweep has to find arrowheads under arcs, or it checks only the easy case
    expect(covered).toBeGreaterThan(50)
  })

  it("turns the handle whose arc is pressed, wherever no other handle's band lies", () => {
    const { radiusPx, gripPx } = DEFAULT_SIZES
    expectInEveryView(function* (q, view) {
      const layout = layoutOf(q, DEFAULT_SIZES)
      for (const [i, area] of layout.areas.entries()) {
        if (!area) continue
        const { points } = layout.arcs[i]
        for (const k of [2, points.length >> 2, points.length >> 1]) {
          const x = points[k].x * radiusPx
          const y = points[k].y * radiusPx
          const crowded = layout.areas.some(
            (other, j) =>
              other &&
              j !== i &&
              (inBand(other, x, y) ||
                Math.hypot(layout.heads[j].x - x, layout.heads[j].y - y) <
                  gripPx / 2 + 1),
          )
          if (crowded) continue
          const reached = pressAt(layout, x, y, DEFAULT_SIZES)
          const name = arcName(layout.arcs[i])
          if (reached !== name) {
            yield `${name} at ${view} turns ${reached}`
            break
          }
        }
      }
    })
  })

  it("gives a press where two arcs cross to the one drawn nearer there, whichever way the camera looks", () => {
    let crossings = 0
    const { radiusPx, gripPx } = DEFAULT_SIZES
    expectInEveryView(function* (q, view) {
      const layout = layoutOf(q, DEFAULT_SIZES, 96)
      const { arcs, areas, heads } = layout
      for (const [i, a] of arcs.entries()) {
        if (!areas[i]) continue
        for (const [j, b] of arcs.entries()) {
          if (j <= i || !areas[j] || a.axis === b.axis) continue
          // An arc's ends lie on the edge of its band: a press there is
          // half outside it
          const ends = [a, b].flatMap(({ points }) => [
            points[0],
            points[points.length - 1],
          ])
          for (const p of a.points) {
            const x = p.x * radiusPx
            const y = p.y * radiusPx
            if (distanceToArc(b, x, y, radiusPx) > 1) continue
            const atAnEnd = ends.some(
              (end) =>
                Math.hypot(end.x * radiusPx - x, end.y * radiusPx - y) < 2,
            )
            if (atAnEnd) continue
            // The point of b drawn there, and how near it is
            const onB = b.points.reduce((best, c) =>
              Math.hypot(c.x * radiusPx - x, c.y * radiusPx - y) <
              Math.hypot(best.x * radiusPx - x, best.y * radiusPx - y)
                ? c
                : best,
            )
            // Too close to tell which is nearer, or crowded by more arcs
            if (Math.abs(p.depth - onB.depth) < 0.1) continue
            const crowded = areas.some(
              (other, k) =>
                other &&
                k !== i &&
                k !== j &&
                distanceToArc(arcs[k], x, y, radiusPx) < gripPx,
            )
            const nearHead = areas.some(
              (other, k) =>
                other && Math.hypot(heads[k].x - x, heads[k].y - y) < gripPx,
            )
            if (crowded || nearHead) continue
            crossings++
            const nearer = p.depth > onB.depth ? a : b
            const reached = pressAt(layout, x, y, DEFAULT_SIZES)
            if (reached !== arcName(nearer)) {
              yield `${arcName(a)} × ${arcName(b)} at ${view} turns ${reached} (${x.toFixed(1)},${y.toFixed(1)} ${p.depth.toFixed(2)}/${onB.depth.toFixed(2)})`
            }
          }
        }
      }
    })

    // The sweep has to find crossings, or it checks nothing
    expect(crossings).toBeGreaterThan(100)
  })
})

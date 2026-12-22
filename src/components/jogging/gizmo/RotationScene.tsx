import { Vector3 } from "three"
import { isSameJogHandle, JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import { arcGrabAreasOf } from "./arcGrabAreas"
import {
  ARC_PLANE,
  ARC_RADIUS,
  arcAngles,
  arcHead,
  projectJogArcs,
} from "./arcs"
import {
  centerDot,
  coneOutline,
  type GizmoShape,
  type GizmoShapes,
  handleOpacity,
  px,
} from "./GizmoScene"
import {
  ARROW_HEAD_LENGTH,
  ARROW_HEAD_RADIUS,
  gizmoGrabSizes,
  HALVES,
  NOWHERE,
  overlayKey,
  type PlaceOverlay,
} from "./gizmoShared"
import { onScreen } from "./gizmoView"

const TUBE_RADIUS = 0.025

/**
 * The rotation gizmo is drawn larger by 1 / this (gizmoRadiusPx), so its
 * arrowheads, scaled by it, come out as large as the translation gizmo's
 */
const HEAD_SCALE = ARC_RADIUS + ARROW_HEAD_RADIUS

/**
 * Cuts the bands of the handles to the arcs of a gizmo turned by `q`, and
 * puts their buttons on the arrowheads
 */
export const placeArcs: PlaceOverlay = (q, { size, radius, overlay }) => {
  const at = (value: number) => (size / 2 + value).toFixed(2)
  const polygonOf = (points: { x: number; y: number }[]) =>
    `polygon(${points.map((p) => `${at(p.x)}px ${at(p.y)}px`).join(", ")})`
  const pathOf = (points: { x: number; y: number }[]) =>
    `M${points.map((p) => `${at(p.x)} ${at(p.y)}`).join("L")}Z`
  const arcs = projectJogArcs(q)
  const areas = arcGrabAreasOf(arcs, gizmoGrabSizes(size, radius))
  let placedAll = true
  for (const [i, arc] of arcs.entries()) {
    const get = (part?: string) => overlay.get(overlayKey(arc, part))
    const [button, halo, ring] = [get(), get("halo"), get("focus")]
    const halves = HALVES.flatMap((half) => get(half) ?? [])
    if (!button || !halo || !ring || halves.length < HALVES.length) {
      placedAll = false
      continue
    }
    const area = areas[i]
    // On the arrowhead also where a press reaches none of the handle: the
    // keyboard's focus shows there
    Object.assign(button.style, {
      left: `${at(arc.head.x * radius)}px`,
      top: `${at(arc.head.y * radius)}px`,
      zIndex: area ? String(area.headLayer) : "0",
      pointerEvents: area ? "" : "none",
    })
    button.dataset.band = area ? "shown" : "none"
    halo.style.clipPath = area ? polygonOf(area.band) : NOWHERE
    ring.setAttribute("d", area ? pathOf(area.band) : "")
    for (const [k, element] of halves.entries()) {
      const half = area?.halves[k]
      Object.assign(element.style, {
        clipPath: half ? polygonOf(half.polygon) : NOWHERE,
        zIndex: half ? String(half.layer) : "0",
        pointerEvents: half ? "" : "none",
      })
    }
  }
  return placedAll
}

/** How many steps an arc is drawn in */
const ARC_STEPS = 48

/**
 * The line through `points`, cut where it goes behind the center of the
 * gizmo or comes back before it
 */
function cutAtCenterDepth(points: readonly Vector3[]) {
  const runs = [{ front: points[0].z >= 0, points: [points[0]] }]
  for (let i = 1; i < points.length; i++) {
    const point = points[i]
    const front = point.z >= 0
    const run = runs[runs.length - 1]
    if (front !== run.front) {
      const before = points[i - 1]
      const cut = before.clone().lerp(point, before.z / (before.z - point.z))
      run.points.push(cut)
      runs.push({ front, points: [cut] })
    }
    runs[runs.length - 1].points.push(point)
  }
  return runs
}

/**
 * The rounded look of a tube's open end: half the ellipse that its cross
 * section is seen as, beyond the end of the line at `end`, which goes on
 * toward `onward`
 */
function tubeEnd(
  end: Vector3,
  onward: Vector3,
  tubeRadius: number,
  radius: number,
) {
  const along = onScreen(onward)
  const shown = Math.hypot(along.x, along.y)
  const u =
    shown > 1e-6 ? { x: along.x / shown, y: along.y / shown } : { x: 1, y: 0 }
  const center = onScreen(end)
  const b = tubeRadius * radius
  const side = (sign: number) =>
    `${px(center.x * radius - u.y * b * sign)} ${px(center.y * radius + u.x * b * sign)}`
  const turn = px((Math.atan2(u.y, u.x) * 180) / Math.PI)
  return `M${side(1)}A${px(b * Math.abs(onward.z))} ${px(b)} ${turn} 0 0 ${side(-1)}Z`
}

type Piece = { front: boolean; depth: number; shape: GizmoShape }

/**
 * The circles about the axes: an arc per direction, each with an arrowhead
 * the way it turns, lit as a whole. The arcs lie on a sphere, so what is
 * before its center covers what is behind it.
 */
export const arcShapes: GizmoShapes = (q, { radius, lit, disabled }) => {
  const arcs: Piece[] = []
  const heads: Piece[] = []
  for (const axis of JOG_AXES) {
    const plane = q.clone().multiply(ARC_PLANE[axis])
    for (const direction of JOG_DIRECTIONS) {
      const isLit = isSameJogHandle(lit, { axis, direction })
      const headSize = HEAD_SCALE * (isLit ? 1.2 : 1)
      const look = {
        color: gizmoAxisColors[axis],
        opacity: handleOpacity(isLit, disabled),
      }

      // The arc ends at the base of its arrowhead: faint (disabled), the two
      // would show over each other
      const under = (ARROW_HEAD_LENGTH * headSize) / 2 / ARC_RADIUS
      const { start, end } = arcAngles(direction)
      const [from, to] =
        direction === "+" ? [start, end - under] : [start + under, end]
      const points = Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
        const angle = from + ((to - from) * i) / ARC_STEPS
        return new Vector3(Math.cos(angle), Math.sin(angle), 0)
          .multiplyScalar(ARC_RADIUS)
          .applyQuaternion(plane)
      })
      for (const run of cutAtCenterDepth(points)) {
        const line = run.points.map((point) => {
          const { x, y } = onScreen(point)
          return `${px(x * radius)} ${px(y * radius)}`
        })
        arcs.push({
          front: run.front,
          depth:
            run.points.reduce((sum, p) => sum + p.z, 0) / run.points.length,
          shape: {
            ...look,
            d: `M${line.join("L")}`,
            width: 2 * TUBE_RADIUS * (isLit ? 1.5 : 1) * radius,
          },
        })
      }

      // The end without the arrowhead: the start of the + arc, the end of
      // the − arc
      const tail = direction === "+" ? start : end
      const way = direction === "+" ? -1 : 1
      const tailAt = new Vector3(Math.cos(tail), Math.sin(tail), 0)
        .multiplyScalar(ARC_RADIUS)
        .applyQuaternion(plane)
      const onward = new Vector3(-Math.sin(tail), Math.cos(tail), 0)
        .multiplyScalar(way)
        .applyQuaternion(plane)
      arcs.push({
        front: tailAt.z >= 0,
        depth: tailAt.z,
        shape: {
          ...look,
          d: tubeEnd(tailAt, onward, TUBE_RADIUS * (isLit ? 1.5 : 1), radius),
        },
      })

      const head = arcHead(direction)
      const center = head.position.applyQuaternion(plane)
      heads.push({
        front: center.z >= 0,
        depth: center.z,
        shape: {
          ...look,
          d: coneOutline(
            center,
            head.tangent.applyQuaternion(plane),
            ARROW_HEAD_LENGTH * headSize,
            ARROW_HEAD_RADIUS * headSize,
            radius,
          ),
        },
      })
    }
  }

  const farToNear = (pieces: Piece[], front: boolean) =>
    pieces
      .filter((piece) => piece.front === front)
      .sort((a, b) => a.depth - b.depth)
      .map((piece) => piece.shape)
  return [
    ...farToNear(arcs, false),
    ...farToNear(heads, false),
    centerDot(radius),
    ...farToNear(arcs, true),
    ...farToNear(heads, true),
  ]
}

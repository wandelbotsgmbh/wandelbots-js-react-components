import type { Vector3 } from "three"
import { isSameJogHandle, JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import { grabAreasOf, projectJogHandles } from "./arrows"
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
  overlayKey,
  type PlaceOverlay,
} from "./gizmoShared"
import { onScreen, UNIT_VECTOR } from "./gizmoView"

const SHAFT_RADIUS = 0.026

const SHAFT_LENGTH = 1 - ARROW_HEAD_LENGTH

/** Labels sit this far out from the center, in gizmo radii: just past the tips */
const LABEL_DISTANCE = 1.18

/** Lays the grab bars and the labels over the arrows of a gizmo turned by `q` */
export const placeArrows: PlaceOverlay = (q, { size, radius, overlay }) => {
  const fromCorner = (value: number) => `${size / 2 + value}px`
  const tips = projectJogHandles(q)
  const areas = grabAreasOf(tips, gizmoGrabSizes(size, radius))
  let placedAll = true
  for (const [i, tip] of tips.entries()) {
    const bar = overlay.get(overlayKey(tip))
    const area = areas[i]
    if (!bar) {
      placedAll = false
    } else if (!area) {
      // A press here could not tell this handle from another, so it takes
      // none: the user orbits the view. The keyboard's focus still reaches it.
      bar.style.pointerEvents = "none"
    } else {
      Object.assign(bar.style, {
        left: fromCorner(area.x),
        top: fromCorner(area.y),
        width: `${area.length}px`,
        transform: `translateY(-50%) rotate(${area.angle}rad)`,
        zIndex: String(area.layer),
        pointerEvents: "",
      })
    }
    if (tip.direction === "-") continue
    const label = overlay.get(overlayKey(tip, "label"))
    if (!label) placedAll = false
    else {
      label.style.left = fromCorner(tip.x * radius * LABEL_DISTANCE)
      label.style.top = fromCorner(tip.y * radius * LABEL_DISTANCE)
      label.style.visibility = "visible"
    }
  }
  return placedAll
}

/** A shaft along `direction`, between two distances from the center */
function shaftOutline(
  direction: Vector3,
  from: number,
  to: number,
  halfWidth: number,
  radius: number,
) {
  const along = onScreen(direction)
  const shown = Math.hypot(along.x, along.y)
  // Seen end on, only the arrowhead shows
  if (shown < 1e-6) return ""
  const v = { x: -along.y / shown, y: along.x / shown }
  const at = (distance: number, side: number) =>
    `${px((along.x * distance + v.x * halfWidth * side) * radius)} ${px((along.y * distance + v.y * halfWidth * side) * radius)}`
  return `M${at(to, 1)}L${at(from, 1)}L${at(from, -1)}L${at(to, -1)}Z`
}

/**
 * The arrows: a half per direction, shaft and arrowhead in one outline, lit
 * as a whole
 */
export const arrowShapes: GizmoShapes = (q, { radius, lit, disabled }) => {
  const halves = JOG_AXES.flatMap((axis) =>
    JOG_DIRECTIONS.map((direction) => {
      const way = UNIT_VECTOR[axis]
        .clone()
        .multiplyScalar(direction === "+" ? 1 : -1)
        .applyQuaternion(q)
      const isLit = isSameJogHandle(lit, { axis, direction })
      const shaft = SHAFT_RADIUS * (isLit ? 1.5 : 1)
      const head = isLit ? 1.2 : 1
      // Toward the viewer, a shaft comes out of the center dot
      const from = way.z > 0 ? 0.065 : 0
      const shape: GizmoShape = {
        d:
          shaftOutline(way, from, SHAFT_LENGTH, shaft, radius) +
          coneOutline(
            way.clone().multiplyScalar(1 - ARROW_HEAD_LENGTH / 2),
            way,
            ARROW_HEAD_LENGTH * head,
            ARROW_HEAD_RADIUS * head,
            radius,
          ),
        color: gizmoAxisColors[axis],
        opacity: handleOpacity(isLit, disabled),
      }
      return { depth: way.z, shape }
    }),
  ).sort((a, b) => a.depth - b.depth)

  // The center dot lies over the arrows that point away, under the others
  return [
    ...halves.filter((half) => half.depth <= 0).map((half) => half.shape),
    centerDot(radius),
    ...halves.filter((half) => half.depth > 0).map((half) => half.shape),
  ]
}

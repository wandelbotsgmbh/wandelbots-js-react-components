import { type RefObject, useRef } from "react"
import { Quaternion, type Vector3 } from "three"
import type { JogHandle } from "../jogHandle"
import type { GizmoOverlay, PlaceOverlay } from "./gizmoShared"
import { onScreen } from "./gizmoView"
import { useGizmoTurn } from "./useGizmoTurn"

/** One piece of the drawing, in px from the gizmo center, y pointing down */
export type GizmoShape = {
  /** SVG path data */
  d: string
  color: string
  /** The path is a line this wide, in px; without it, an outline to fill */
  width?: number
  opacity?: number
}

/**
 * What the drawing of a motion (its arrows, or its arcs) is made of, back to
 * front: as the camera sees it turned by `orientation`, at `radius` px per
 * gizmo radius
 */
export type GizmoShapes = (
  orientation: Quaternion,
  look: {
    radius: number
    /** The handle to draw highlighted: held, active or hovered */
    lit: JogHandle | null
    disabled: boolean
  },
) => GizmoShape[]

/** Before the first orientation, the gizmo is drawn as it is */
const UNTURNED = new Quaternion()

/** How faint a handle's arrow or arc is while the gizmo is disabled */
export const handleOpacity = (lit: boolean, disabled: boolean) =>
  disabled && !lit ? 0.35 : 1

export const px = (value: number) => value.toFixed(2)

/** The point where the three axes meet */
export function centerDot(radius: number): GizmoShape {
  const r = px(0.07 * radius)
  return {
    d: `M${r} 0A${r} ${r} 0 1 1 -${r} 0A${r} ${r} 0 1 1 ${r} 0Z`,
    color: "#c4c8d0",
  }
}

/**
 * The outline of an arrowhead: a cone `length` long about `center`, pointing
 * along `axis`, both as the camera sees them, in gizmo radii. Seen at an
 * angle, its base is an ellipse, and its sides touch that ellipse.
 */
export function coneOutline(
  center: Vector3,
  axis: Vector3,
  length: number,
  baseRadius: number,
  radius: number,
) {
  const along = onScreen(axis)
  // How much of the cone's length shows: all of it across the screen
  const shown = Math.hypot(along.x, along.y)
  const u =
    shown > 1e-6 ? { x: along.x / shown, y: along.y / shown } : { x: 1, y: 0 }
  const v = { x: -u.y, y: u.x }
  const middle = onScreen(center)
  const base = {
    x: (middle.x - (along.x * length) / 2) * radius,
    y: (middle.y - (along.y * length) / 2) * radius,
  }
  const height = shown * length * radius
  // The base: half as deep as the cone's axis points at the viewer
  const a = baseRadius * Math.abs(axis.z) * radius
  const b = baseRadius * radius
  const at = (s: number, t: number) =>
    `${px(base.x + u.x * s + v.x * t)} ${px(base.y + u.y * s + v.y * t)}`
  const turn = px((Math.atan2(u.y, u.x) * 180) / Math.PI)
  const arcTo = (s: number, t: number) =>
    `A${px(a)} ${px(b)} ${turn} 1 1 ${at(s, t)}`

  // Seen nearly along its axis, the tip lies within the base
  if (height <= a) return `M${at(a, 0)}${arcTo(-a, 0)}${arcTo(a, 0)}Z`
  const s = (a * a) / height
  const t = b * Math.sqrt(1 - (a / height) ** 2)
  return `M${at(height, 0)}L${at(s, t)}${arcTo(s, -t)}Z`
}

const SVG_NS = "http://www.w3.org/2000/svg"

/** Draws `shapes` into `svg` in their order, reusing the paths it has */
function paint(svg: SVGSVGElement, shapes: readonly GizmoShape[]) {
  while (svg.childElementCount > shapes.length) svg.lastElementChild?.remove()
  for (const [i, { d, color, width, opacity = 1 }] of shapes.entries()) {
    const path =
      svg.children[i] ??
      svg.appendChild(document.createElementNS(SVG_NS, "path"))
    path.setAttribute("d", d)
    path.setAttribute("fill", width ? "none" : color)
    path.setAttribute("stroke", width ? color : "none")
    path.setAttribute("stroke-width", px(width ?? 0))
    path.setAttribute("opacity", String(opacity))
  }
}

/**
 * The gizmo's drawing, in SVG: what `shapes` gives, turned by `orientation`
 * whenever it turns, with the overlay laid over it by `place`
 */
export function GizmoScene({
  orientation,
  lit,
  disabled,
  size,
  radius,
  overlay,
  place,
  shapes,
}: {
  orientation: RefObject<Quaternion | null>
  /** The handle to draw highlighted: held, active or hovered */
  lit: JogHandle | null
  disabled: boolean
  /** Side of the gizmo, in px */
  size: number
  radius: number
  overlay: RefObject<GizmoOverlay>
  place: PlaceOverlay
  shapes: GizmoShapes
}) {
  const svg = useRef<SVGSVGElement>(null)

  useGizmoTurn(orientation, (q) => {
    if (svg.current) {
      paint(svg.current, shapes(q ?? UNTURNED, { radius, lit, disabled }))
    }
    return q !== null && place(q, { size, radius, overlay: overlay.current })
  })

  return (
    <svg
      ref={svg}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      strokeLinejoin="round"
      style={{
        position: "absolute",
        inset: 0,
        overflow: "visible",
        pointerEvents: "none",
      }}
    />
  )
}

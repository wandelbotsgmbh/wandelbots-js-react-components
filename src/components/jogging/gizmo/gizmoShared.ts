import type { RefObject } from "react"
import type { Quaternion } from "three"
import type { JogHandle } from "../jogHandle"
import type { useJogControls } from "../useJogControls"
import { ARC_RADIUS } from "./arcs"
import type { JogGrabSizes } from "./arrows"

// The words the gizmo's code uses:
//
// - handle: one jog control, an axis and a direction, e.g. X+ or Rx+
//   (JogHandle). Translating, it is half of an arrow. Rotating, it is an arc.
// - scene: the gizmo's drawing of its arrows or arcs, in SVG (GizmoScene)
// - handles: the elements laid over the drawing, which take the presses and
//   the keyboard's focus (…Handles). The button of a handle names it, e.g.
//   "Jog X+".
// - overlay: those elements, placed by the scene each time the gizmo turns,
//   without React (GizmoOverlay)
// - view: NOVA's axes as the camera of the app's 3D view sees them
//   (JoggingGizmoOrientation, gizmoView.ts)
// - frame: the axes the robot jogs along, e.g. the world's or the tool's
//   (frameQuaternion)
// - grab area: where a press reaches a handle. A bar along an arrow
//   (arrows.ts). A band along an arc, in two halves, and a circle on the
//   arc's arrowhead (arcGrabAreas.ts).
// - layer: which grab area is on top where two overlap
// - highlight: the tint of a grab area while it is hovered or held

/** Length of an arrowhead, in gizmo radii: an arrow is 1 long */
export const ARROW_HEAD_LENGTH = 0.32

/** Radius of an arrowhead's base, in gizmo radii */
export const ARROW_HEAD_RADIUS = 0.097

/** The side of a gizmo, in px, that the measures below are made for */
const REFERENCE_SIZE_PX = 200

/**
 * The px measures of a gizmo `size` px wide, in proportion to it, so that a
 * small gizmo looks like a large one, only smaller. The grab sizes are
 * explained at JogGrabSizes.
 */
export function gizmoMeasures(size: number) {
  const scale = size / REFERENCE_SIZE_PX
  return {
    /** Room around the gizmo: a label pointing straight up or down just fits */
    marginPx: 23 * scale,
    gripPx: 30 * scale,
    innerPx: 10 * scale,
    beyondTipPx: 10 * scale,
    // An arrow shorter than this points within about 13° of the line of sight
    minTipPx: 16 * scale,
    /** The axis labels, which stay readable on a small gizmo */
    labelFontPx: Math.max(10, 13 * scale),
  }
}

/**
 * Px per gizmo radius in a gizmo `size` px wide, which keeps its margin free:
 * at least 1, so that an unmeasured gizmo still draws. The rotation gizmo is
 * drawn larger by as much as its arcs with their arrowheads are shorter than
 * the arrows: both gizmos look as large.
 */
export function gizmoRadiusPx(size: number, motion: "translate" | "rotate") {
  const radius = Math.max(1, size / 2 - gizmoMeasures(size).marginPx)
  return motion === "rotate"
    ? radius / (ARC_RADIUS + ARROW_HEAD_RADIUS)
    : radius
}

/** The grab sizes of a gizmo `size` px wide, with `radiusPx` px per radius */
export const gizmoGrabSizes = (
  size: number,
  radiusPx: number,
): JogGrabSizes => ({
  ...gizmoMeasures(size),
  radiusPx,
  headLength: ARROW_HEAD_LENGTH,
})

/**
 * The elements laid over the gizmo, by {@link overlayKey}. The scene places
 * them each frame the gizmo turns, directly, so that orbiting does not
 * re-render React.
 */
export type GizmoOverlay = Map<string, HTMLElement | SVGElement>

/** The key of a part of a handle's overlay: its button, its label, … */
export const overlayKey = ({ axis, direction }: JogHandle, part = "button") =>
  `${part}:${axis}${direction}`

/** A ref callback that registers an overlay element under `key` */
export const overlayRef =
  (overlay: RefObject<GizmoOverlay>, key: string) =>
  (node: HTMLElement | SVGElement | null) => {
    if (node) overlay.current.set(key, node)
    else overlay.current.delete(key)
  }

/** A band takes presses in two halves: see JogArcGrabArea */
export const HALVES = ["half0", "half1"] as const

/** A clip path that shows nothing and takes no press */
export const NOWHERE = "polygon(0 0, 0 0, 0 0)"

/** How a scene places the overlay over a gizmo turned by `orientation` */
export type PlaceOverlay = (
  orientation: Quaternion,
  layout: { size: number; radius: number; overlay: GizmoOverlay },
) => boolean

/** What the handle half of a gizmo (laid over the drawing) gets */
export type GizmoHandlesProps = {
  /** Whether a handle shows as pressed: held or shown as active */
  isPressed: (handle: JogHandle) => boolean
  /** The handle the pointer is over, none while disabled */
  hovered: JogHandle | null
  disabled: boolean
  size: number
  onHover: (handle: JogHandle | null) => void
  handlersFor: ReturnType<typeof useJogControls>["handlersFor"]
  label: (handle: JogHandle) => string
  overlay: RefObject<GizmoOverlay>
}

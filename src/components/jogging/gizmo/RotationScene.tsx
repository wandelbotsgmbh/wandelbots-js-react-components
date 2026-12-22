import { Quaternion } from "three"
import { JOG_DIRECTIONS } from "../jogHandle"
import { arcGrabAreasOf } from "./arcGrabAreas"
import {
  ARC_PLANE,
  ARC_RADIUS,
  ARC_SWEEP,
  arcAngles,
  arcHead,
  projectJogArcs,
} from "./arcs"
import { type GizmoAxisProps, HandleMaterial, HeadCone } from "./GizmoScene"
import {
  ARROW_HEAD_RADIUS,
  gizmoGrabSizes,
  HALVES,
  NOWHERE,
  overlayKey,
  type PlaceOverlay,
} from "./gizmoShared"
import { UNIT_VECTOR } from "./gizmoView"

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

/**
 * The circle about one axis: an arc per direction, each with an arrowhead the
 * way it turns, lit as a whole
 */
export function Arcs({ axis, lit, disabled }: GizmoAxisProps) {
  return (
    <group quaternion={ARC_PLANE[axis]}>
      {JOG_DIRECTIONS.map((direction) => {
        const look = { axis, lit: lit === direction, disabled }
        const tube = look.lit ? TUBE_RADIUS * 1.5 : TUBE_RADIUS
        const head = arcHead(direction)
        return (
          <group key={direction}>
            <mesh rotation={[0, 0, arcAngles(direction).start]}>
              <torusGeometry args={[ARC_RADIUS, tube, 12, 48, ARC_SWEEP]} />
              <HandleMaterial {...look} />
            </mesh>
            <HeadCone
              {...look}
              size={HEAD_SCALE}
              position={head.position}
              quaternion={new Quaternion().setFromUnitVectors(
                UNIT_VECTOR.y,
                head.tangent,
              )}
            />
          </group>
        )
      })}
    </group>
  )
}

import { Quaternion } from "three"
import { JOG_DIRECTIONS } from "../jogHandle"
import { grabAreasOf, projectJogHandles } from "./arrows"
import { type GizmoAxisProps, HandleMaterial, HeadCone } from "./GizmoScene"
import {
  ARROW_HEAD_LENGTH,
  gizmoGrabSizes,
  overlayKey,
  type PlaceOverlay,
} from "./gizmoShared"
import { UNIT_VECTOR } from "./gizmoView"

const SHAFT_RADIUS = 0.035

const SHAFT_LENGTH = 1 - ARROW_HEAD_LENGTH

/** Labels sit this far out from the center, in gizmo radii: just past the tips */
const LABEL_DISTANCE = 1.18

/** Lays the grab bars and the labels over the arrows of a gizmo turned by `q` */
export const placeArrows: PlaceOverlay = (q, { size, radius, overlay }) => {
  const px = (value: number) => `${size / 2 + value}px`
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
        left: px(area.x),
        top: px(area.y),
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
      label.style.left = px(tip.x * radius * LABEL_DISTANCE)
      label.style.top = px(tip.y * radius * LABEL_DISTANCE)
    }
  }
  return placedAll
}

/** One axis: a half arrow per direction, shaft and arrowhead, lit as a whole */
export function Arrow({ axis, lit, disabled }: GizmoAxisProps) {
  return (
    <group
      quaternion={new Quaternion().setFromUnitVectors(
        UNIT_VECTOR.y,
        UNIT_VECTOR[axis],
      )}
    >
      {JOG_DIRECTIONS.map((direction) => {
        const look = { axis, lit: lit === direction, disabled }
        const shaft = look.lit ? SHAFT_RADIUS * 1.5 : SHAFT_RADIUS
        return (
          // The minus half is the plus half turned around
          <group
            key={direction}
            rotation={[direction === "+" ? 0 : Math.PI, 0, 0]}
          >
            <mesh position={[0, SHAFT_LENGTH / 2, 0]}>
              <cylinderGeometry args={[shaft, shaft, SHAFT_LENGTH, 12]} />
              <HandleMaterial {...look} />
            </mesh>
            <HeadCone {...look} position={[0, 1 - ARROW_HEAD_LENGTH / 2, 0]} />
          </group>
        )
      })}
    </group>
  )
}

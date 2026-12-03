import { useMemo, useRef } from "react"
import { type Group, Quaternion } from "three"
import {
  JOG_AXES,
  JOG_DIRECTIONS,
  type JogAxis,
  type JogDirection,
} from "../jogHandle"
import { grabAreasOf, projectJogHandles } from "./arrows"
import {
  ARROW_HEAD_LENGTH as HEAD_LENGTH,
  ARROW_HEAD_RADIUS as HEAD_RADIUS,
  axisColor,
  type GizmoSceneProps,
  gizmoGrabSizes,
  handleKey,
  handleOpacity,
  labelKey,
  UP,
} from "./gizmoShared"
import { UNIT_VECTOR } from "./gizmoView"
import { useGizmoTurn } from "./useGizmoTurn"

const SHAFT_RADIUS = 0.035

/** Labels sit this far out from the center, in gizmo radii: just past the tips */
const LABEL_DISTANCE = 1.18

/**
 * The translation gizmo's arrows, turned by `orientation` whenever it turns.
 * Also lays the grab bars and labels over them.
 */
export function TranslationScene({
  orientation,
  lit,
  disabled,
  size,
  radius,
  overlay,
}: GizmoSceneProps) {
  const group = useRef<Group>(null)
  const center = size / 2

  useGizmoTurn(
    orientation,
    group,
    (q) => {
      let placedAll = true
      const tips = projectJogHandles(q)
      const areas = grabAreasOf(tips, gizmoGrabSizes(size, radius))
      for (const [i, tip] of tips.entries()) {
        const grip = overlay.current.get(handleKey(tip)) as
          | HTMLElement
          | undefined
        const area = areas[i]
        if (!grip) {
          placedAll = false
        } else if (area) {
          grip.style.left = `${center + area.x}px`
          grip.style.top = `${center + area.y}px`
          grip.style.width = `${area.length}px`
          grip.style.transform = `translateY(-50%) rotate(${area.angle}rad)`
          grip.style.zIndex = String(area.layer)
          grip.style.pointerEvents = ""
        } else {
          // A press here could not tell this handle from another one, so it
          // takes none: the user orbits the view, or jogs with the buttons.
          // The keyboard's focus still reaches it, but does not jog.
          grip.style.pointerEvents = "none"
        }
        if (tip.direction !== "+") continue
        const label = overlay.current.get(labelKey(tip.axis)) as
          | HTMLElement
          | undefined
        if (label) {
          label.style.left = `${center + tip.x * radius * LABEL_DISTANCE}px`
          label.style.top = `${center + tip.y * radius * LABEL_DISTANCE}px`
        } else {
          placedAll = false
        }
      }
      return placedAll
    },
    `${size}:${radius}`,
  )

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#c4c8d0" />
      </mesh>
      {JOG_AXES.map((axis) => (
        <Arrow
          key={axis}
          axis={axis}
          color={axisColor(axis)}
          lit={lit?.axis === axis ? lit.direction : null}
          disabled={disabled}
        />
      ))}
    </group>
  )
}

/**
 * One axis: a half arrow per direction, shaft and arrowhead, so the half a
 * handle covers lights up as a whole
 */
function Arrow({
  axis,
  color,
  lit,
  disabled,
}: {
  axis: JogAxis
  color: string
  lit: JogDirection | null
  disabled: boolean
}) {
  const rotation = useMemo(
    () => new Quaternion().setFromUnitVectors(UP, UNIT_VECTOR[axis]),
    [axis],
  )
  const shaftLength = 1 - HEAD_LENGTH

  return (
    <group quaternion={rotation}>
      {JOG_DIRECTIONS.map((direction) => {
        const isLit = lit === direction
        const opacity = handleOpacity(isLit, disabled)
        const shaftRadius = isLit ? SHAFT_RADIUS * 1.5 : SHAFT_RADIUS
        return (
          // The minus half is the plus half turned around
          <group
            key={direction}
            rotation={[direction === "+" ? 0 : Math.PI, 0, 0]}
          >
            <mesh position={[0, shaftLength / 2, 0]}>
              <cylinderGeometry
                args={[shaftRadius, shaftRadius, shaftLength, 12]}
              />
              <meshBasicMaterial
                color={color}
                transparent={opacity < 1}
                opacity={opacity}
              />
            </mesh>
            <mesh
              position={[0, 1 - HEAD_LENGTH / 2, 0]}
              scale={isLit ? 1.2 : 1}
            >
              <coneGeometry args={[HEAD_RADIUS, HEAD_LENGTH, 20]} />
              <meshBasicMaterial
                color={color}
                transparent={opacity < 1}
                opacity={opacity}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

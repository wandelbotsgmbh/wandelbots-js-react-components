import { type ThreeElements, useThree } from "@react-three/fiber"
import {
  type ComponentType,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react"
import type { Group, Quaternion } from "three"
import {
  JOG_AXES,
  type JogAxis,
  type JogDirection,
  type JogHandle,
} from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import {
  ARROW_HEAD_LENGTH,
  ARROW_HEAD_RADIUS,
  type GizmoOverlay,
  type PlaceOverlay,
} from "./gizmoShared"
import { useGizmoTurn } from "./useGizmoTurn"

/** What the drawing of one axis (its arrow, or its arcs) gets */
export type GizmoAxisProps = {
  axis: JogAxis
  /** The direction to draw highlighted */
  lit: JogDirection | null
  disabled: boolean
}

/**
 * The gizmo's 3D drawing, in its canvas: an `Axis` for each axis, turned by
 * `orientation` whenever it turns, with the overlay laid over it by `place`.
 * Zooms the camera to `radius` px per gizmo radius.
 */
export function GizmoScene({
  orientation,
  lit,
  disabled,
  size,
  radius,
  overlay,
  place,
  Axis,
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
  Axis: ComponentType<GizmoAxisProps>
}) {
  const group = useRef<Group>(null)
  const camera = useThree((state) => state.camera)

  // The radius follows the size, which draws anew (useGizmoTurn)
  useLayoutEffect(() => {
    camera.zoom = radius
    camera.updateProjectionMatrix()
  }, [camera, radius])

  useGizmoTurn(
    orientation,
    group,
    (q) => place(q, { size, radius, overlay: overlay.current }),
    size,
  )

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#c4c8d0" />
      </mesh>
      {JOG_AXES.map((axis) => (
        <Axis
          key={axis}
          axis={axis}
          lit={lit?.axis === axis ? lit.direction : null}
          disabled={disabled}
        />
      ))}
    </group>
  )
}

type HandleLook = { axis: JogAxis; lit: boolean; disabled: boolean }

/**
 * The material of a handle's arrow or arc: faint while the gizmo is disabled,
 * unless lit. Solid otherwise: see-through, a shaft's end shows in its
 * arrowhead as a dot.
 */
export function HandleMaterial({ axis, lit, disabled }: HandleLook) {
  const opacity = disabled && !lit ? 0.35 : 1
  return (
    <meshBasicMaterial
      color={gizmoAxisColors[axis]}
      transparent={opacity < 1}
      opacity={opacity}
    />
  )
}

/** An arrowhead, `size` times as large as an arrow's, and larger while lit */
export function HeadCone({
  axis,
  lit,
  disabled,
  size = 1,
  ...placement
}: HandleLook &
  Pick<ThreeElements["mesh"], "position" | "quaternion"> & { size?: number }) {
  return (
    <mesh {...placement} scale={lit ? size * 1.2 : size}>
      <coneGeometry args={[ARROW_HEAD_RADIUS, ARROW_HEAD_LENGTH, 20]} />
      <HandleMaterial axis={axis} lit={lit} disabled={disabled} />
    </mesh>
  )
}

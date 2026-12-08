import { Matrix4, Quaternion, Vector3 } from "three"
import {
  JOG_AXES,
  JOG_DIRECTIONS,
  type JogAxis,
  type JogDirection,
} from "../jogHandle"
import { onScreen, type ScreenPoint } from "./gizmoView"

// The rotation gizmo draws a circle about each axis and an arc per direction
// on it, with an arrowhead the way the arc turns, as the teaching app does

/** Radius of the circles, in gizmo radii: an arrow of the translation gizmo is 1 long */
export const ARC_RADIUS = 0.8

/** Where the + arc starts on its circle, in radians */
const ARC_START = 0.45

/** How far an arc reaches around its circle, in radians */
export const ARC_SWEEP = 2.25

const plane = (u: Vector3, v: Vector3) =>
  new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(u, v, u.clone().cross(v)),
  )

/**
 * The plane of each axis's circle, turned from the XY plane: angle 0 lies
 * along its x, a quarter turn along its y, and its z is the axis, so a
 * growing angle turns the positive way about it (right-hand rule)
 */
export const ARC_PLANE: Record<JogAxis, Quaternion> = {
  x: plane(new Vector3(0, 1, 0), new Vector3(0, 0, 1)),
  y: plane(new Vector3(-1, 0, 0), new Vector3(0, 0, 1)),
  z: plane(new Vector3(1, 0, 0), new Vector3(0, 1, 0)),
}

/**
 * Where the arc of `direction` starts and ends on its circle, and where its
 * arrowhead sits, in radians. The − arc is the + arc half a turn on, with its
 * arrowhead at its start, pointing back: the two arrowheads sit beside each
 * other and point apart.
 */
export function arcAngles(direction: JogDirection) {
  const start = direction === "+" ? ARC_START : ARC_START + Math.PI
  const end = start + ARC_SWEEP
  return { start, end, head: direction === "+" ? end : start }
}

/**
 * Where the arrowhead of `direction` sits on its circle, and the way it
 * points: along the circle, backward for the − arc. In the circle's plane
 * (ARC_PLANE).
 */
export function arcHead(direction: JogDirection) {
  const { head } = arcAngles(direction)
  const sign = direction === "+" ? 1 : -1
  return {
    position: new Vector3(Math.cos(head), Math.sin(head), 0).multiplyScalar(
      ARC_RADIUS,
    ),
    tangent: new Vector3(-Math.sin(head) * sign, Math.cos(head) * sign, 0),
  }
}

/** A rotation handle's arc where the gizmo draws it, in gizmo radii */
export type ProjectedJogArc = {
  axis: JogAxis
  direction: JogDirection
  /** Points along the arc from its start to its end */
  points: ScreenPoint[]
  /** The arrowhead */
  head: ScreenPoint
  /** How open the circle looks: 1 seen face on, 0 edge on */
  openness: number
}

/**
 * Where the arcs of a gizmo turned by `frameInCamera` appear, each with
 * `samples` + 1 points
 */
export function projectJogArcs(
  frameInCamera: Quaternion,
  samples = 24,
): ProjectedJogArc[] {
  return JOG_AXES.flatMap((axis) => {
    const inCamera = frameInCamera.clone().multiply(ARC_PLANE[axis])
    const at = (angle: number) =>
      onScreen(
        new Vector3(Math.cos(angle), Math.sin(angle), 0)
          .multiplyScalar(ARC_RADIUS)
          .applyQuaternion(inCamera),
      )
    const openness = Math.abs(new Vector3(0, 0, 1).applyQuaternion(inCamera).z)

    return JOG_DIRECTIONS.map((direction) => {
      const { start, end, head } = arcAngles(direction)
      return {
        axis,
        direction,
        points: Array.from({ length: samples + 1 }, (_, i) =>
          at(start + ((end - start) * i) / samples),
        ),
        head: at(head),
        openness,
      }
    })
  })
}

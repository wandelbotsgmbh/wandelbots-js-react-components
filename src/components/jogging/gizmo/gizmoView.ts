import { Matrix4, type Object3D, Quaternion, Vector3 } from "three"
import type { JogAxis } from "../jogHandle"

/** The unit vector along each axis */
export const UNIT_VECTOR: Record<JogAxis, Vector3> = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
}

/**
 * Where a vector seen by the gizmo's camera lands on screen: three.js
 * cameras look down −Z with +Y up, so at (x, −y), y pointing down as on
 * screen; depth only decides what is in front. `+ 0` folds −0 into 0.
 */
export const onScreen = (v: Vector3) => ({
  x: v.x + 0,
  y: -v.y + 0,
  depth: v.z,
})

/** A point on screen, as {@link onScreen} gives it */
export type ScreenPoint = ReturnType<typeof onScreen>

/**
 * The jog frame as the camera sees it, `camera⁻¹ · frame`: what turns the
 * gizmo so that the handle pointing right on screen moves the robot right on
 * screen. Both are world orientations, so this works whichever axis is up.
 */
export function jogFrameInCamera(
  cameraWorldQuaternion: Quaternion,
  frameWorldQuaternion: Quaternion,
  target = new Quaternion(),
): Quaternion {
  return target
    .copy(cameraWorldQuaternion)
    .invert()
    .multiply(frameWorldQuaternion)
}

/**
 * NOVA's axes (Z up) in a Y-up scene: NOVA's X is the scene's X, its Y the
 * scene's -Z, its Z the scene's Y, as the teaching app's gizmo has it
 */
export const NOVA_AXES_IN_SCENE = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(1, 0, 0),
    new Vector3(0, 0, -1),
    new Vector3(0, 1, 0),
  ),
)

const cameraWorld = new Quaternion()

const NOVA_AXES_AS_THEY_ARE = new Quaternion()

/** The cameras already warned about, so each is warned about once */
const warnedCameras = new WeakSet<Object3D>()

/**
 * NOVA's axes as `camera` sees them, in a scene that is Z up or Y up by the
 * camera's up: see JoggingGizmoOrientation
 */
export function novaAxesSeenBy(
  camera: Object3D,
  target = new Quaternion(),
): Quaternion {
  let novaAxes = NOVA_AXES_AS_THEY_ARE
  if (camera.up.z <= 0.5) {
    novaAxes = NOVA_AXES_IN_SCENE
    if (camera.up.y <= 0.5 && !warnedCameras.has(camera)) {
      warnedCameras.add(camera)
      console.warn(
        "JoggingGizmoOrientation takes a scene as Y up or Z up, from its camera's up. This camera's up is neither, so the gizmo takes the scene as Y up, and its arrows may not point where the robot goes.",
      )
    }
  }
  camera.getWorldQuaternion(cameraWorld)
  return jogFrameInCamera(cameraWorld, novaAxes, target)
}

/**
 * Below this, two rotations count as the same: about a sixtieth of a degree,
 * far under what shows on screen and far over float noise
 */
const SAME_ROTATION_EPSILON = 1e-8

/**
 * Whether `next` is a different rotation from `previous`, so the gizmo has to
 * be drawn anew. A camera orientation computed afresh each frame differs in
 * its last digits without turning, and a quaternion and its negation are the
 * same rotation, so this compares rotations, not numbers.
 */
export function hasTurned(
  previous: Quaternion | null,
  next: Quaternion,
): boolean {
  if (!previous) return true
  return Math.abs(previous.dot(next)) < 1 - SAME_ROTATION_EPSILON
}

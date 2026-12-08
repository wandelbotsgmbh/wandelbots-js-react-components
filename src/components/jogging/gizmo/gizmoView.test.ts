import { renderHook } from "@testing-library/react"
import {
  Group,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Vector2,
  Vector3,
} from "three"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { about, expectTip, tipOf } from "./__fixtures__/helpers"
import { projectJogHandles } from "./arrows"
import {
  hasTurned,
  jogFrameInCamera,
  novaAxesSeenBy,
  UNIT_VECTOR,
} from "./gizmoView"
import { useJogFrameInView } from "./useJogFrameInView"

describe("jogFrameInCamera", () => {
  it("applies the frame first, then the camera", () => {
    // Frame: X turned onto Y. Camera: tilted a quarter turn about X, so
    // world Y points away from it.
    const camera = about([1, 0, 0], 90)
    const frame = about([0, 0, 1], 90)
    const q = jogFrameInCamera(camera, frame)

    expectTip(q, "x+", 0, 0)
    expect(tipOf(q, "x+").depth).toBeLessThan(0)
  })
})

describe("novaAxesSeenBy", () => {
  /** The playground's camera: Y up, at (2, 1.5, 2), looking at the robot */
  function playgroundCamera() {
    const camera = new PerspectiveCamera()
    camera.position.set(2, 1.5, 2)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    return camera
  }

  /**
   * RobotPad's camera: its whole scene is Z up, like NOVA's world, so the
   * camera's up is Z
   */
  function zUpCamera() {
    const camera = new PerspectiveCamera()
    camera.up.set(0, 0, 1)
    camera.position.set(3.3, -3.65, 3.2)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    return camera
  }

  /**
   * Where the robot is drawn. In a Y-up scene, as this library and the
   * teaching app draw it: in a group that turns NOVA's Z up into the scene's
   * Y up. In a Z-up scene, as RobotPad draws it: as NOVA has it.
   */
  function robotInScene(camera: PerspectiveCamera) {
    const nova = new Group()
    if (camera.up.z < 0.5) nova.rotation.x = -Math.PI / 2
    const robot = new Object3D()
    nova.add(robot)
    nova.updateMatrixWorld()
    return robot
  }

  /** Where a small move along `direction` (in NOVA's coordinates) goes on screen, y down */
  function movedOnScreen(camera: PerspectiveCamera, direction: Vector3) {
    const robot = robotInScene(camera)
    const from = robot.localToWorld(new Vector3()).project(camera)
    const to = robot
      .localToWorld(direction.clone().multiplyScalar(1e-3))
      .project(camera)
    return new Vector2(to.x - from.x, from.y - to.y).normalize()
  }

  const tool = about([0, 0, 1], 90).multiply(about([1, 0, 0], 30))

  it.each([
    ["a Y-up scene like the playground's", playgroundCamera, new Quaternion()],
    ["a Y-up scene, in the tool's frame", playgroundCamera, tool],
    ["a Z-up scene like RobotPad's", zUpCamera, new Quaternion()],
    ["a Z-up scene, in the tool's frame", zUpCamera, tool],
  ])("points every arrow where the robot goes in %s, reading only the camera", (_, cameraOf, frame) => {
    const camera = cameraOf()
    // What JoggingGizmoOrientation reports, turned by the frame in the gizmo
    const { result } = renderHook(() =>
      useJogFrameInView({ current: novaAxesSeenBy(camera) }, frame),
    )
    const view = result.current.current
    if (!view) throw new Error("no orientation")
    for (const handle of projectJogHandles(view)) {
      const move = UNIT_VECTOR[handle.axis]
        .clone()
        .multiplyScalar(handle.direction === "+" ? 1 : -1)
        .applyQuaternion(frame)
      const drawn = new Vector2(handle.x, handle.y).normalize()
      const degreesOff =
        (Math.acos(Math.min(1, drawn.dot(movedOnScreen(camera, move)))) * 180) /
        Math.PI
      expect(degreesOff, `${handle.axis}${handle.direction}`).toBeLessThan(1)
    }
  })

  describe("a camera whose up is neither Y nor Z", () => {
    // The test setup keeps console.warn quiet with a spy, from beforeAll on
    const warn = () => vi.mocked(console.warn)
    beforeEach(() => warn().mockClear())

    it("is said once, as the gizmo cannot know which way NOVA's Z points", () => {
      const camera = new PerspectiveCamera()
      camera.up.set(1, 0, 0)

      novaAxesSeenBy(camera)
      novaAxesSeenBy(camera)

      expect(warn()).toHaveBeenCalledTimes(1)
      expect(warn()).toHaveBeenCalledWith(
        expect.stringContaining("JoggingGizmoOrientation"),
      )
    })

    it("is not said for a Y-up or a Z-up camera", () => {
      novaAxesSeenBy(playgroundCamera())
      novaAxesSeenBy(zUpCamera())

      expect(warn()).not.toHaveBeenCalled()
    })
  })
})

describe("hasTurned", () => {
  it("ignores float noise in a rotation computed afresh each frame", () => {
    const a = new Quaternion(
      -0.443021187480076,
      -0.17232801649986043,
      -0.3189451122511099,
      0.8199446917592028,
    )
    const b = new Quaternion(
      -0.4430211874800762,
      -0.17232801649986057,
      -0.31894511225111,
      0.8199446917592027,
    )

    expect(hasTurned(a, b)).toBe(false)
  })

  it("sees a turn of a tenth of a degree", () => {
    expect(hasTurned(new Quaternion(), about([0, 0, 1], 0.1))).toBe(true)
  })

  it("treats a quaternion and its negation as the same rotation", () => {
    const q = about([1, 0, 0], 30)
    const negated = new Quaternion(-q.x, -q.y, -q.z, -q.w)

    expect(hasTurned(q, negated)).toBe(false)
  })

  it("has always turned from no rotation at all", () => {
    expect(hasTurned(null, new Quaternion())).toBe(true)
  })
})

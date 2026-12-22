import { describe, expect, test } from "vitest"
import {
  cellFramesOf,
  controllerWorldOf,
  liveCellFramesOf,
  poseInMotionGroupWorld,
  poseInNovaWorld,
} from "./cellFrames"
import {
  composePoses,
  invertPose,
  multiplyQuaternions,
  type PlainPose,
  quaternionOfAxisAngle,
} from "./poseMath"

const NO_ROTATION = { x: 0, y: 0, z: 0, w: 1 }
const FANUC_CHAIN_OFFSET: PlainPose = {
  position: [0, 0, 450],
  quaternion: NO_ROTATION,
}

function expectPose(actual: PlainPose, expected: PlainPose) {
  actual.position.forEach((value, index) => {
    expect(value).toBeCloseTo(expected.position[index] ?? 0, 6)
  })
  // q and -q are the same rotation
  const sign =
    actual.quaternion.w * expected.quaternion.w +
      actual.quaternion.x * expected.quaternion.x +
      actual.quaternion.y * expected.quaternion.y +
      actual.quaternion.z * expected.quaternion.z <
    0
      ? -1
      : 1
  for (const key of ["x", "y", "z", "w"] as const) {
    expect(sign * actual.quaternion[key]).toBeCloseTo(
      expected.quaternion[key],
      6,
    )
  }
}

describe("cellFramesOf", () => {
  test("a floor robot without a chain offset has its world at nova_world", () => {
    const mounting: PlainPose = {
      position: [1200, -300, 0],
      quaternion: quaternionOfAxisAngle([0, 0, 1], 0.7),
    }
    const frames = cellFramesOf(mounting)
    expectPose(frames.motionGroupWorld, {
      position: [0, 0, 0],
      quaternion: NO_ROTATION,
    })
    expectPose(frames.dhStart, mounting)
    expectPose(frames.base, mounting)
  })

  test("a floor FANUC's world is 450 mm above nova_world, as the virtual controller reports it", () => {
    // The controller reports the coordinate system nova_world at
    // [0, 0, -450] in its world, with the mounting at its origin
    const frames = cellFramesOf(
      { position: [0, 0, 0], quaternion: NO_ROTATION },
      FANUC_CHAIN_OFFSET,
    )
    expectPose(invertPose(frames.motionGroupWorld), {
      position: [0, 0, -450],
      quaternion: NO_ROTATION,
    })
    expectPose(frames.dhStart, {
      position: [0, 0, 450],
      quaternion: NO_ROTATION,
    })
  })

  test("a ceiling robot's world moves down by its chain offset", () => {
    const mounting: PlainPose = {
      position: [800, 0, 2000],
      quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
    }
    const frames = cellFramesOf(mounting, FANUC_CHAIN_OFFSET)
    // A translation by the mounting's rotation of the offset
    expectPose(frames.motionGroupWorld, {
      position: [0, 0, -450],
      quaternion: NO_ROTATION,
    })
    expectPose(frames.dhStart, {
      position: [800, 0, 1550],
      quaternion: mounting.quaternion,
    })
    expectPose(frames.base, mounting)
  })

  test("the DH start is the mounting, seen from the motion group's world", () => {
    // The controller reports the mounting (the DH start) in its own world
    const mounting: PlainPose = {
      position: [-500, 900, 1300],
      quaternion: quaternionOfAxisAngle([0, 1, 0], -Math.PI / 2),
    }
    const frames = cellFramesOf(mounting, FANUC_CHAIN_OFFSET)
    expectPose(poseInMotionGroupWorld(frames.dhStart, frames), mounting)
  })
})

describe("poseInMotionGroupWorld and poseInNovaWorld", () => {
  const mounting: PlainPose = {
    position: [800, 0, 2000],
    quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
  }
  const frames = cellFramesOf(mounting, FANUC_CHAIN_OFFSET)
  const taught: PlainPose = {
    position: [100, 200, 300],
    quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
  }

  test("a pose taught in nova_world is shifted back into the motion group's world", () => {
    expectPose(poseInMotionGroupWorld(taught, frames), {
      position: [100, 200, 750],
      quaternion: taught.quaternion,
    })
  })

  test("are inverse to each other", () => {
    expectPose(
      poseInNovaWorld(poseInMotionGroupWorld(taught, frames), frames),
      taught,
    )
  })

  test("the TCP seen through the DH chain is the TCP of the motion group's world", () => {
    // TCP in nova_world = M · O · FK = S · (M · FK)
    const flangeInDhStart: PlainPose = {
      position: [775, 0, 760],
      quaternion: quaternionOfAxisAngle([1, 0, 0], Math.PI),
    }
    const throughChain = composePoses(frames.dhStart, flangeInDhStart)
    const fromController = poseInNovaWorld(
      composePoses(mounting, flangeInDhStart),
      frames,
    )
    expectPose(throughChain, fromController)
  })
})

describe("liveCellFramesOf", () => {
  const novaWorldOfFanuc: PlainPose = {
    position: [0, 0, -450],
    quaternion: NO_ROTATION,
  }

  test("places the FANUC of the virtual controller as it publishes itself", () => {
    // nova_world [0, 0, -450] in its world, controller mounting at the
    // origin, so the published base mounting is [0, 0, -450]
    const frames = liveCellFramesOf({
      controllerWorld: controllerWorldOf(novaWorldOfFanuc),
      mounting: { position: [0, 0, -450], quaternion: NO_ROTATION },
      chainOffset: FANUC_CHAIN_OFFSET,
    })
    expectPose(frames.motionGroupWorld, {
      position: [0, 0, 450],
      quaternion: NO_ROTATION,
    })
    expectPose(frames.dhStart, {
      position: [0, 0, 450],
      quaternion: NO_ROTATION,
    })
    // The base plate on the floor of nova_world
    expectPose(frames.base, {
      position: [0, 0, 0],
      quaternion: NO_ROTATION,
    })
  })

  test("gives the frames of cellFramesOf when the controller lists nova_world as S⁻¹", () => {
    const mounting: PlainPose = {
      position: [500, -200, 1400],
      quaternion: multiplyQuaternions(
        quaternionOfAxisAngle([0, 0, 1], Math.PI),
        quaternionOfAxisAngle([1, 0, 0], Math.PI),
      ),
    }
    const expected = cellFramesOf(mounting, FANUC_CHAIN_OFFSET)
    const frames = liveCellFramesOf({
      controllerWorld: controllerWorldOf(invertPose(expected.motionGroupWorld)),
      // published: S⁻¹ · M = M · O⁻¹
      mounting: composePoses(mounting, invertPose(FANUC_CHAIN_OFFSET)),
      chainOffset: FANUC_CHAIN_OFFSET,
    })
    expectPose(frames.motionGroupWorld, expected.motionGroupWorld)
    expectPose(frames.dhStart, expected.dhStart)
    expectPose(frames.base, mounting)
  })

  test("takes a controller without nova_world (wbr before !2484) as nova_world", () => {
    const mounting: PlainPose = {
      position: [100, 200, 0],
      quaternion: quaternionOfAxisAngle([0, 0, 1], 0.5),
    }
    const frames = liveCellFramesOf({
      controllerWorld: controllerWorldOf(undefined),
      mounting,
    })
    expectPose(frames.motionGroupWorld, {
      position: [0, 0, 0],
      quaternion: NO_ROTATION,
    })
    expectPose(frames.dhStart, mounting)
    expectPose(frames.base, mounting)
  })

  test("a second motion group of a controller has its base at W · mounting", () => {
    // Its controller lists nova_world for its first motion group (FANUC)
    const controllerWorld = controllerWorldOf(novaWorldOfFanuc)
    const mounting: PlainPose = {
      position: [1000, 0, 0],
      quaternion: quaternionOfAxisAngle([0, 0, 1], Math.PI / 2),
    }
    const staubliOffset: PlainPose = {
      position: [0, 0, 478],
      quaternion: NO_ROTATION,
    }
    const frames = liveCellFramesOf({
      controllerWorld,
      mounting,
      chainOffset: staubliOffset,
    })
    expectPose(frames.base, {
      position: [1000, 0, 450],
      quaternion: mounting.quaternion,
    })
    expectPose(frames.dhStart, {
      position: [1000, 0, 928],
      quaternion: mounting.quaternion,
    })
  })
})

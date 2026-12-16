import { JointTypeEnum } from "@wandelbots/nova-js/v2"
import {
  ConnectedMotionGroup,
  JoggerConnection,
  JoggingStore,
} from "@wandelbots/wandelbots-js-react-components"
import { type Loading, useAsync } from "./connections"
import type { PlaygroundInstance } from "./instance"

// What the older parts of the library work with (Robot, LinearAxis,
// JoggingJointValueControl, VelocitySlider, ...): a ConnectedMotionGroup and
// a JoggingStore. The newer parts have a RobotSession, see connections.ts.

/** The ConnectedMotionGroup of a motion group, as an app connects it */
export function useConnectedMotionGroup(
  instance: PlaygroundInstance,
  motionGroupId: string | undefined,
): Loading<ConnectedMotionGroup> {
  return useAsync(
    motionGroupId,
    (id) =>
      ConnectedMotionGroup.connect(instance.nova, id, {
        cellId: instance.cellId,
      }),
    (motionGroup) => motionGroup.dispose(),
  )
}

/**
 * A JoggingStore of a motion group, opened as JoggingPanel does it:
 * `JoggerConnection.open`, then `JoggingStore.loadFor`.
 */
export function useJoggingStore(
  instance: PlaygroundInstance,
  motionGroupId: string,
): Loading<JoggingStore> {
  return useAsync(
    motionGroupId,
    async (id) => {
      const jogger = await JoggerConnection.open(instance.nova, id, {
        cellId: instance.cellId,
      })
      try {
        return await JoggingStore.loadFor(jogger)
      } catch (error) {
        // Also closes the motion stream that open() opened
        jogger.dispose()
        throw error
      }
    },
    // Closes the jogger with its motion stream
    (store) => store.dispose(),
  )
}

/** The number of the last press per store (see startStoreJogging) */
const jogPresses = new WeakMap<JoggingStore, number>()

function nextJogPress(store: JoggingStore) {
  const press = (jogPresses.get(store) ?? 0) + 1
  jogPresses.set(store, press)
  return press
}

/**
 * Jogs a joint, or the TCP along an axis of the world, while a button is
 * pressed, with the velocity of the store, as the tabs of JoggingPanel do:
 * the jog command goes out only after NOVA has confirmed the jogging
 * websocket (about 0.1 to 0.5 s). A press that ends before
 * (stopStoreJogging) moves nothing, and an error goes to the console instead
 * of being uncaught.
 */
export async function startStoreJogging(
  store: JoggingStore,
  command:
    | { joint: number; direction: "-" | "+" }
    | { axis: "x" | "y" | "z"; direction: "-" | "+" },
) {
  const press = nextJogPress(store)
  try {
    if (!("joint" in command)) {
      store.jogger.orientation = "coordsys"
    }
    // Not store.activate(): with an increment selected in JoggingPanel (saved
    // in localStorage), it would open a trajectory instead of jogging
    await store.jogger.setJoggingMode("jogging")

    // The button was released (or another one pressed) while the jogging
    // websocket opened: this press moves nothing
    if (press !== jogPresses.get(store)) return

    if ("joint" in command) {
      // A prismatic joint (a linear axis) moves in mm/s
      const revolute = store.jointType === JointTypeEnum.RevoluteJoint
      await store.jogger.rotateJoints({
        joint: command.joint,
        direction: command.direction,
        velocityUnit: revolute ? "rad/s" : "mm/s",
        velocityValue: revolute
          ? store.rotationVelocityRadsPerSec
          : store.translationVelocityMmPerSec,
      })
    } else {
      await store.jogger.translateTCP({
        axis: command.axis,
        direction: command.direction,
        velocityMmPerSec: store.translationVelocityMmPerSec,
      })
    }
  } catch (error) {
    console.error("Jogging failed:", error)
  }
}

/** Ends the press of startStoreJogging: stops the motion and the jogging */
export async function stopStoreJogging(store: JoggingStore) {
  nextJogPress(store)
  await store.jogger.stop()
  await store.deactivate()
}

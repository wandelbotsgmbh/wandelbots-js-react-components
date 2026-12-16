import type { AutoReconnectingWebsocket } from "@wandelbots/nova-js"
import {
  type MotionGroupDescription,
  type MotionGroupState,
  Nova,
  type RobotControllerState,
} from "@wandelbots/nova-js/v2"
import { autorun } from "mobx"
import { describe, expect, test, vi } from "vitest"
import { ur5eMotionGroupState } from "../../components/jogging/__fixtures__/motionStreamMockData"
import type { ConnectionLogger } from "../connectionLogger"
import { RobotMotionStream } from "./RobotMotionStream"

test("motion stream", async () => {
  const nova = new Nova({
    instanceUrl: "https://mock.example.com",
  })

  const motionStream = await RobotMotionStream.open(nova, "0@mock-ur5e")
  expect(motionStream.joints.length).toBe(6)

  // Test changing the url (e.g. changing response_rate)
  motionStream.motionStateSocket.changeUrl(
    nova.makeWebsocketURL(
      "/cells/cell/motion-groups/0@mock-ur5e/state-stream?response_rate=100",
    ),
  )

  await motionStream.motionStateSocket.firstMessage()

  expect(motionStream.motionStateSocket.url).toBe(
    "wss://mock.example.com/api/v2/cells/cell/motion-groups/0@mock-ur5e/state-stream?response_rate=100",
  )
})

// As the robot session's stream (see loadRobotResources.test.ts): a busy page
// cannot follow NOVA's controller cycle
test("motion stream asks NOVA for the motion state at most 30 times a second", async () => {
  const nova = new Nova({
    instanceUrl: "https://mock.example.com",
  })

  const motionStream = await RobotMotionStream.open(nova, "0@mock-ur5e")

  const stream = new URL(motionStream.motionStateSocket.url)
  expect(
    Number(stream.searchParams.get("response_rate")),
  ).toBeGreaterThanOrEqual(33)
  motionStream.dispose()
})

// A client of another nova-js version (here: the shape of the cell-scoped
// NovaClient of nova-js 3): the library connects with its own client
test("motion stream with a client of another nova-js version", async () => {
  const otherClient = {
    config: { instanceUrl: "https://mock.example.com", cellId: "cell" },
    accessToken: null,
  }

  const motionStream = await RobotMotionStream.open(otherClient, "0@mock-ur5e")
  expect(motionStream.joints.length).toBe(6)
  expect(motionStream.nova).toBeInstanceOf(Nova)
  expect(motionStream.nova).not.toBe(otherClient)
})

/** Stands in for the state-stream websocket, driven by hand */
class FakeMotionStateSocket extends EventTarget {
  send(state: MotionGroupState) {
    this.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ result: state }) }),
    )
  }
}

function makeMotionStream(
  logger?: ConnectionLogger,
  description = {} as MotionGroupDescription,
) {
  const socket = new FakeMotionStateSocket()
  const motionStream = new RobotMotionStream(
    "https://mock.example.com",
    {} as RobotControllerState,
    ur5eMotionGroupState,
    description,
    structuredClone(ur5eMotionGroupState),
    socket as unknown as AutoReconnectingWebsocket,
    "cell",
    { logger },
  )
  return { motionStream, socket }
}

/**
 * A reading of the fixture robot at rest as a real sensor delivers it: every
 * joint and the TCP pose off by a little `noise`
 */
function noisyReading(noise: number): MotionGroupState {
  const reading = structuredClone(ur5eMotionGroupState)
  reading.joint_position = reading.joint_position.map((joint) => joint + noise)
  reading.tcp_pose = {
    position: reading.tcp_pose?.position?.map((value) => value + noise * 500),
    orientation: reading.tcp_pose?.orientation?.map((value) => value + noise),
  }
  return reading
}

/**
 * Pose readouts poll `readoutState` from a requestAnimationFrame loop, outside
 * any MobX reaction, so these tests read it the same way. A real robot's
 * sensors jitter while it stands still (a UR by ~0.2 mm), and every pose that
 * differed at all flickered 2-decimal readouts. Only the readout holds back:
 * the stored state, which step jogs plan from, keeps following the stream.
 * (Ported from RobotPad.)
 */
test("motion stream readout holds while a standing robot's sensors jitter", () => {
  const { motionStream, socket } = makeMotionStream()
  const shown = new Set([motionStream.readoutState.joint_position[0]])

  for (const noise of [0.00015, -0.00015, 0.0001, -0.0001]) {
    socket.send(noisyReading(noise))
    shown.add(motionStream.readoutState.joint_position[0])
  }

  expect([...shown]).toEqual([ur5eMotionGroupState.joint_position[0]])
  expect(motionStream.rapidlyChangingMotionState.joint_position[0]).toBeCloseTo(
    (ur5eMotionGroupState.joint_position[0] ?? 0) - 0.0001,
    8,
  )
})

/**
 * A reaction that observes the readout must get the new pose together with
 * the new joints: the readout switches on the joints, and the stream writes
 * each field in its own action, so the pose has to be stored first
 */
test("motion stream readout shows the new pose together with the new joints", () => {
  const { motionStream, socket } = makeMotionStream()
  let notified = motionStream.readoutState
  const dispose = autorun(() => {
    notified = motionStream.readoutState
  })

  const reading = noisyReading(0.001)
  socket.send(reading)

  expect(notified.joint_position).toEqual(reading.joint_position)
  expect(notified.tcp_pose?.position).toEqual(reading.tcp_pose?.position)
  dispose()
})

test("motion stream readout follows a slow movement once it adds up", () => {
  const { motionStream, socket } = makeMotionStream()
  const resting = motionStream.readoutState.joint_position[0] ?? 0

  // Far less per message than the noise filter lets through, polled every message
  let offset = 0
  let shown = 0
  for (let message = 0; message < 20; message++) {
    offset += 0.00005
    socket.send(noisyReading(offset))
    shown = (motionStream.readoutState.joint_position[0] ?? 0) - resting
  }

  expect(shown).toBeGreaterThan(0)
  expect(offset - shown).toBeLessThanOrEqual(0.0002 + 1e-12)
})

test("motion stream readout applies a TCP switch while the robot stands still", () => {
  const { motionStream, socket } = makeMotionStream()
  expect(motionStream.readoutState.tcp).toBe("Flange")

  // Switching the TCP moves the reported pose without any joint motion
  const reading = noisyReading(0)
  reading.tcp = "Gripper"
  reading.tcp_pose = { position: [0, 0, 100], orientation: [0, 0, 0] }
  socket.send(reading)

  expect(motionStream.readoutState.tcp).toBe("Gripper")
  expect(motionStream.readoutState.tcp_pose?.position).toEqual([0, 0, 100])
})

test("motion stream reports an incomplete pose to the app's logger as a debug line, not as a warning per message", () => {
  const logger = { info: vi.fn(), debug: vi.fn(), warn: vi.fn() }
  const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const { socket } = makeMotionStream(logger)

  const reading = noisyReading(0.001)
  reading.tcp_pose = { position: [1, 2, 3] }
  socket.send(reading)

  expect(logger.debug).toHaveBeenCalledTimes(1)
  expect(logger.warn).not.toHaveBeenCalled()
  expect(consoleWarn).not.toHaveBeenCalled()
  consoleWarn.mockRestore()
})

// The description is loaded once, with the session. A TCP that is added or
// edited afterwards is not in it, or with its old offset: a 10 mm step then
// moved the robot by the whole length of the tool (NOVA 26.10, 2026-12-16).
describe("the offset of a TCP from the flange", () => {
  const down = [Math.PI, 0, 0]
  /** A message of a robot whose tool is `length` mm long and points down */
  const withTool = (
    tcp: string,
    length: number,
    flange = [400, 0, 500],
  ): MotionGroupState => ({
    ...structuredClone(ur5eMotionGroupState),
    tcp,
    flange_pose: { position: flange, orientation: down },
    tcp_pose: {
      position: [flange[0] ?? 0, flange[1] ?? 0, (flange[2] ?? 0) - length],
      orientation: down,
    },
  })
  const description = {
    tcps: {
      Gripper: {
        name: "Gripper",
        pose: { position: [0, 0, 200], orientation: [0, 0, 0] },
      },
    },
  } as unknown as MotionGroupDescription

  const expectLength = (
    offset: { position?: number[]; orientation?: number[] } | undefined,
    length: number,
  ) => {
    for (const [axis, value] of [0, 0, length].entries()) {
      expect(offset?.position?.[axis]).toBeCloseTo(value, 6)
      expect(offset?.orientation?.[axis]).toBeCloseTo(0, 6)
    }
  }

  test("is what the robot reports for the active TCP, when the description does not know it", () => {
    const { motionStream, socket } = makeMotionStream(undefined, description)

    socket.send(withTool("Added", 150))

    expectLength(motionStream.tcpOffsetOf("Added"), 150)
  })

  test("is what the robot reports for the active TCP, when the description has an older one", () => {
    const { motionStream, socket } = makeMotionStream(undefined, description)

    socket.send(withTool("Gripper", 60))

    expectLength(motionStream.tcpOffsetOf("Gripper"), 60)
  })

  test("stays the same while the robot moves", () => {
    const { motionStream, socket } = makeMotionStream(undefined, description)

    socket.send(withTool("Added", 150))
    socket.send(withTool("Added", 150, [100, 300, 700]))

    expectLength(motionStream.tcpOffsetOf("Added"), 150)
  })

  // The stream keeps the last complete pose: with the flange of a later
  // message, or under the name of another TCP, it is another offset
  test.each([
    ["while the robot moves", "Gripper", 200],
    ["with another TCP", "Added", undefined],
  ])("is not taken from poses of different messages: an incomplete pose %s", (_when, tcp, length) => {
    const { motionStream, socket } = makeMotionStream(undefined, description)

    socket.send(withTool("Gripper", 200))
    socket.send({
      ...withTool(tcp, 150, [100, 300, 900]),
      tcp_pose: { position: [100, 300, 750] },
    })

    const offset = motionStream.tcpOffsetOf(tcp)
    if (length === undefined) {
      expect(offset).toBeUndefined()
    } else {
      expectLength(offset, length)
    }
  })

  // A UR reports "Flange" and has no TCPs in its description
  test("is none for a robot that reports its flange as the TCP", () => {
    const { motionStream } = makeMotionStream()

    expectLength(motionStream.tcpOffsetOf("Flange"), 0)
  })

  test("is the one of the description for a TCP that is not active", () => {
    const { motionStream } = makeMotionStream(undefined, description)

    expectLength(motionStream.tcpOffsetOf("Gripper"), 200)
  })

  test("is not known for a TCP that neither has", () => {
    const { motionStream } = makeMotionStream(undefined, description)

    expect(motionStream.tcpOffsetOf("Deleted")).toBeUndefined()
  })
})

import type { AutoReconnectingWebsocket } from "@wandelbots/nova-js"
import { Nova } from "@wandelbots/nova-js/v2"
import { expect, test, vi } from "vitest"
import { ConnectedMotionGroup } from "./ConnectedMotionGroup"

const instanceUrl = "https://mock.example.com"

/** The websockets that `nova` opens from now on, with `close` watched */
function recordWebsockets(nova: Nova) {
  const sockets: AutoReconnectingWebsocket[] = []
  const open = nova.openReconnectingWebsocket.bind(nova)
  vi.spyOn(nova, "openReconnectingWebsocket").mockImplementation((path) => {
    const socket = open(path)
    // `dispose` closes too
    vi.spyOn(socket, "close")
    sockets.push(socket)
    return socket
  })
  return sockets
}

function expectAllClosed(sockets: AutoReconnectingWebsocket[]) {
  for (const socket of sockets) expect(socket.close).toHaveBeenCalled()
}

test("dispose closes the websockets of the motion group", async () => {
  const motionGroup = await ConnectedMotionGroup.connect(
    new Nova({ instanceUrl }),
    "0@mock-ur5e",
  )
  const closeMotionState = vi.spyOn(motionGroup.motionStateSocket, "close")
  const closeControllerState = vi.spyOn(
    motionGroup.controllerStateSocket,
    "close",
  )

  motionGroup.dispose()

  expect(closeMotionState).toHaveBeenCalled()
  expect(closeControllerState).toHaveBeenCalled()
})

test("connect closes the websockets it opened when a later step fails", async () => {
  const nova = new Nova({ instanceUrl })
  const sockets = recordWebsockets(nova)
  vi.spyOn(nova.api.motionGroup, "getMotionGroupDescription").mockRejectedValue(
    new Error("no description"),
  )

  await expect(
    ConnectedMotionGroup.connect(nova, "0@mock-ur5e"),
  ).rejects.toThrow("no description")

  expect(sockets).toHaveLength(1)
  expectAllClosed(sockets)
})

test("connect closes its websockets and rejects when it is cancelled", async () => {
  const nova = new Nova({ instanceUrl })
  const sockets = recordWebsockets(nova)
  // The controller never answers
  const getRobotController = vi
    .spyOn(nova.api.controller, "getRobotController")
    .mockReturnValue(new Promise(() => {}))
  const cancel = new AbortController()

  const connecting = ConnectedMotionGroup.connect(nova, "0@mock-ur5e", {
    signal: cancel.signal,
  })
  await vi.waitFor(() => expect(getRobotController).toHaveBeenCalled())
  cancel.abort()

  await expect(connecting).rejects.toThrow(/abort/i)
  expect(sockets).toHaveLength(1)
  expectAllClosed(sockets)
})

test("connectMultiple disposes the motion groups that connected when another fails", async () => {
  const nova = new Nova({ instanceUrl })
  const sockets = recordWebsockets(nova)
  // The first motion group connects, then the second one fails
  const connect = ConnectedMotionGroup.connect.bind(ConnectedMotionGroup)
  let first: Promise<ConnectedMotionGroup> | undefined
  const spy = vi
    .spyOn(ConnectedMotionGroup, "connect")
    .mockImplementationOnce((...args) => {
      first = connect(...args)
      return first
    })
    .mockImplementationOnce(async () => {
      await first
      throw new Error("second fails")
    })

  try {
    await expect(
      ConnectedMotionGroup.connectMultiple(nova, [
        "0@mock-ur5e",
        "0@mock-ur5e",
      ]),
    ).rejects.toThrow("second fails")
  } finally {
    spy.mockRestore()
  }

  // Both websockets of the motion group that connected
  expect(sockets).toHaveLength(2)
  expectAllClosed(sockets)
})

test("connectMultiple rejects at the first failure and stops the other attempts", async () => {
  const nova = new Nova({ instanceUrl })
  const sockets = recordWebsockets(nova)
  // Motion group 0 waits for its controller forever
  vi.spyOn(nova.api.controller, "getRobotController").mockReturnValue(
    new Promise(() => {}),
  )

  // The mock controller has no motion group 1
  await expect(
    ConnectedMotionGroup.connectMultiple(nova, ["0@mock-ur5e", "1@mock-ur5e"]),
  ).rejects.toThrow("not found")

  expect(sockets).toHaveLength(1)
  expectAllClosed(sockets)
})

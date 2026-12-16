import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { RobotControllerState } from "@wandelbots/nova-js/v2"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import {
  controllerState,
  fakeExecution,
  MOTION_GROUP_ID,
  makeHarness,
  motionGroupState,
} from "../../lib/robotSession/__fixtures__/robotSessionHarness"
import { RobotControl } from "./RobotControl"

async function loadSession() {
  const session = await makeHarness().load().ready
  onTestFinished(() => session.dispose())
  return session
}

/** Lets queued promise callbacks run */
async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

describe("RobotControl", () => {
  it("shows the Robot control of its session", async () => {
    const session = await loadSession()

    render(<RobotControl session={session} />)

    expect(screen.getByRole("heading", { name: "Robot control" })).toBeVisible()
    expect(screen.getByRole("tab", { name: "Translate" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  })

  it("lets a panel prop override the session's", async () => {
    const session = await loadSession()
    const onClose = vi.fn()

    render(
      <RobotControl session={session} onClose={onClose} cartesian={false} />,
    )
    fireEvent.click(screen.getByRole("button", { name: "Close" }))

    expect(onClose).toHaveBeenCalledOnce()
    // The session's robot can jog along the TCP's axes; the app said no
    expect(screen.queryByRole("tab", { name: "Translate" })).toBeNull()
  })

  // A positioner or a turntable reports its joints only
  it("shows Move to without a pose for a motion group that reports no TCP pose", async () => {
    const harness = makeHarness()
    const session = await harness.load().ready
    onTestFinished(() => session.dispose())
    const { tcp_pose: _, ...joints } = motionGroupState()
    act(() =>
      harness.source.send({
        ...controllerState(),
        // Moved, so the message is not taken for a standstill one
        motion_groups: [{ ...joints, joint_position: [0.5, 0, 0, 0, 0, 0] }],
      } as unknown as RobotControllerState),
    )
    expect(session.state.rapidlyChangingMotionState.tcp_pose).toBeUndefined()

    render(<RobotControl session={session} />)
    fireEvent.click(screen.getByRole("tab", { name: "Move to" }))

    expect(
      screen.getByRole("textbox", {
        name: "Coordinates XYZ (mm) · Rotation vector (rad)",
      }),
    ).toHaveValue("")
  })

  // An app with several robots gives the panel the selected one. What the
  // panel holds for a robot (a held control, a typed pose, the Move to tab)
  // must not go on with the next: a new session gets a new panel.
  describe("for another session", () => {
    /** A session, activated or not, with its jogger's calls to look at */
    async function loadRobot(activated: boolean) {
      const harness = makeHarness()
      const session = await harness.load().ready
      onTestFinished(() => session.dispose())
      const activate = () =>
        act(() =>
          harness.source.send(controllerState({ mode: "MODE_CONTROL" })),
        )
      if (activated) activate()
      const { jogger } = session.jogging
      vi.spyOn(jogger, "setOptions").mockResolvedValue(undefined as never)
      vi.spyOn(jogger, "setJoggingMode").mockImplementation(async (mode) => {
        jogger.mode = mode
      })
      return {
        session,
        activate,
        translateTCP: vi
          .spyOn(jogger, "translateTCP")
          .mockResolvedValue(undefined as never),
        stop: vi.spyOn(jogger, "stop").mockResolvedValue(undefined as never),
      }
    }

    it("stops a held jog on the robot it moves, and its release stops no other robot", async () => {
      const first = await loadRobot(true)
      const second = await loadRobot(true)
      const { rerender } = render(<RobotControl session={first.session} />)

      fireEvent.pointerDown(screen.getByRole("button", { name: "Jog X+" }), {
        button: 0,
        pointerId: 1,
      })
      await act(flush)
      expect(first.translateTCP).toHaveBeenCalledOnce()

      rerender(<RobotControl session={second.session} />)
      await act(flush)
      expect(first.stop).toHaveBeenCalledOnce()
      expect(first.session.jogging.jogger.mode).toBe("off")

      // The finger comes up on the panel of the second robot
      fireEvent.pointerUp(screen.getByRole("button", { name: "Jog X+" }), {
        pointerId: 1,
      })
      await act(flush)
      expect(second.stop).not.toHaveBeenCalled()
      expect(second.translateTCP).not.toHaveBeenCalled()
    })

    it("plans a pose that was typed for one robot for no other, and opens on the other's own tab", async () => {
      const first = await loadRobot(true)
      const second = await loadRobot(false)
      const { rerender } = render(<RobotControl session={first.session} />)
      fireEvent.click(screen.getByRole("tab", { name: "Move to" }))
      const field = screen.getByRole("textbox", {
        name: "Coordinates XYZ (mm) · Rotation vector (rad)",
      })
      fireEvent.change(field, { target: { value: "(1, 2, 3, 0, 0, 0)" } })
      fireEvent.keyDown(field, { key: "Enter" })
      // Planned (this fake NOVA has no planner, so with an error)
      await waitFor(() =>
        expect(first.session.targetPose.staged?.displayString).toContain("1"),
      )

      rerender(<RobotControl session={second.session} />)
      // The second robot may move now: a typed pose waits for that, and its
      // planning starts at once
      second.activate()

      expect(second.session.targetPose.draft).toBe("")
      expect(second.session.targetPose.confirming).toBe(false)
      await act(flush)
      expect(second.session.targetPose.staged).toBeNull()
      // The first robot's plan went with its panel
      expect(first.session.targetPose.staged).toBeNull()
      expect(screen.getByRole("tab", { name: "Translate" })).toHaveAttribute(
        "aria-selected",
        "true",
      )
    })
  })

  // A linear axis or a turntable: its kinematic model has no inverse solver
  it("moves a robot that takes no TCP poses to typed joint values", async () => {
    const harness = makeHarness()
    harness.api.opts.axiosInstance.get.mockImplementation(
      async (url: string) => ({
        data: url.endsWith("/description")
          ? { name: "custom-UniversalRobots_UR5e-1" }
          : { inverse_solver: null },
      }),
    )
    const session = await harness.load().ready
    onTestFinished(() => session.dispose())
    act(() => harness.source.send(controllerState({ mode: "MODE_CONTROL" })))
    await fakeExecution(session)

    render(<RobotControl session={session} />)
    expect(screen.queryByRole("tab", { name: "Translate" })).toBeNull()
    fireEvent.click(screen.getByRole("tab", { name: "Move to" }))

    const field = screen.getByRole("textbox", { name: "Joint positions (rad)" })
    expect(field).toHaveValue("[0, 0, 0, 0, 0, 0]")
    // Joint values are relative to nothing
    expect(screen.queryByRole("combobox", { name: "Frame" })).toBeNull()

    fireEvent.change(field, { target: { value: "0.5, 0, 0, 0, 0, 0" } })
    fireEvent.keyDown(field, { key: "Enter" })
    await act(async () => {
      for (let i = 0; i < 20; i++) await Promise.resolve()
    })

    expect(session.targetPose.stagedPose).toEqual({
      type: "joint",
      motionGroupId: MOTION_GROUP_ID,
      joints: [0.5, 0, 0, 0, 0, 0],
    })
    // As typed
    expect(field).toHaveValue("0.5, 0, 0, 0, 0, 0")
  })

  // RobotPad's e2e test reads the reason at the coordinates field
  it("says in the Move to field why a robot that is not activated cannot move, once a pose is typed, and plans the pose once the robot is activated", async () => {
    const harness = makeHarness()
    const session = await harness.load().ready
    onTestFinished(() => session.dispose())
    const execution = await fakeExecution(session)
    const settle = () =>
      act(async () => {
        for (let i = 0; i < 20; i++) await Promise.resolve()
      })
    const MUST_BE_ACTIVATED = "The robot must be activated first"

    render(<RobotControl session={session} />)
    fireEvent.click(screen.getByRole("tab", { name: "Move to" }))
    const field = screen.getByRole("textbox", { name: /^Coordinates/ })
    expect(field).toHaveAccessibleDescription("")

    fireEvent.change(field, {
      target: { value: "(400, 0, 310, 3.1416, 0, 0)" },
    })
    expect(field).toHaveAccessibleDescription(MUST_BE_ACTIVATED)

    // Enter keeps the typed pose: nothing is planned for it yet
    fireEvent.keyDown(field, { key: "Enter" })
    await settle()
    expect(field).toHaveValue("(400, 0, 310, 3.1416, 0, 0)")
    expect(field).toHaveAccessibleDescription(MUST_BE_ACTIVATED)
    expect(execution.planTrajectory).not.toHaveBeenCalled()

    act(() => harness.source.send(controllerState({ mode: "MODE_CONTROL" })))
    await settle()
    expect(execution.planTrajectory).toHaveBeenCalledOnce()
    expect(field).toHaveAccessibleDescription("")
    expect(field).toHaveValue("(400, 0, 310, 3.1416, 0, 0)")
  })

  // A held jog stops when its control goes away with the panel; NOVA runs
  // a step to its end, a 10 mm step at 1 mm/s for 10 s
  // RobotPad: a saved pose is selected and plans its own trajectory
  describe("when another flow takes over from the typed pose", () => {
    const TYPED = "(400, 0, 310, 3.1416, 0, 0)"

    async function openMoveTo() {
      const harness = makeHarness()
      const session = await harness.load().ready
      onTestFinished(() => session.dispose())
      act(() => harness.source.send(controllerState({ mode: "MODE_CONTROL" })))
      const execution = await fakeExecution(session)
      render(<RobotControl session={session} />)
      fireEvent.click(screen.getByRole("tab", { name: "Move to" }))
      const field = screen.getByRole("textbox", { name: /^Coordinates/ })
      return { harness, session, execution, field }
    }

    it("plans no pose that was typed less than the pause before", async () => {
      const { session, execution, field } = await openMoveTo()
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
      onTestFinished(() => {
        vi.useRealTimers()
      })

      fireEvent.change(field, { target: { value: TYPED } })
      act(() => session.targetPose.handOver())
      act(() => {
        vi.advanceTimersByTime(500)
      })
      await act(flush)

      expect(execution.planTrajectory).not.toHaveBeenCalled()
      expect(field).toHaveValue(TYPED)
    })

    it("does not plan the typed pose by itself once the robot may move again", async () => {
      const { harness, session, execution, field } = await openMoveTo()
      fireEvent.change(field, { target: { value: TYPED } })
      fireEvent.keyDown(field, { key: "Enter" })
      await act(flush)
      expect(execution.planTrajectory).toHaveBeenCalledOnce()

      act(() => session.targetPose.handOver())
      act(() => harness.source.send(controllerState({ mode: "MODE_MONITOR" })))
      expect(session.safety.canBeMoved).toBe(false)
      act(() => harness.source.send(controllerState({ mode: "MODE_CONTROL" })))
      expect(session.safety.canBeMoved).toBe(true)
      await act(flush)

      expect(execution.planTrajectory).toHaveBeenCalledOnce()
    })
  })

  it("stops the step that it started when it is closed", async () => {
    const harness = makeHarness()
    const session = await harness.load().ready
    onTestFinished(() => session.dispose())
    act(() => harness.source.send(controllerState({ mode: "MODE_CONTROL" })))
    const { jogger } = session.jogging
    vi.spyOn(jogger, "setOptions").mockResolvedValue(undefined as never)
    vi.spyOn(jogger, "setJoggingMode").mockResolvedValue(undefined as never)
    const stop = vi.spyOn(jogger, "stop").mockResolvedValue(undefined)
    let stepOver: () => void = () => {}
    const step = vi
      .spyOn(jogger, "runIncrementalCartesianMotion")
      .mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            stepOver = resolve
          }),
      )
    session.jogging.setSelectedIncrementId("10")
    const { unmount } = render(<RobotControl session={session} />)

    fireEvent.pointerDown(screen.getByRole("button", { name: "Jog X+" }), {
      button: 0,
      pointerId: 1,
    })
    await waitFor(() => expect(step).toHaveBeenCalledOnce())
    expect(stop).not.toHaveBeenCalled()

    unmount()

    expect(stop).toHaveBeenCalledOnce()
    stepOver()
  })
})

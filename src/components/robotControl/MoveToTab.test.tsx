import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { I18nextProvider } from "react-i18next"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { i18n } from "../../i18n/config"
import {
  RobotControlPanel,
  type RobotControlMoveTo,
  type RobotControlPanelProps,
  type RobotControlPose,
} from "./RobotControlPanel"

const CURRENT_POSE: RobotControlPose = {
  position: [539.94, 0, 895],
  orientation: [-3.14, -0.04, 0.8],
}
const TARGET: RobotControlPose = {
  position: [1, 2, 3],
  orientation: [0, 0, 0],
}
const TARGET_TEXT = "(1, 2, 3, 0, 0, 0)"
const OTHER_TEXT = "(9, 9, 9, 0, 0, 0)"
const INVALID = "Please enter valid pose coordinates."
const NOT_PLANNED =
  "The move to this target is no longer planned. Press Enter to plan it again."

function setup(
  moveTo: Partial<RobotControlMoveTo> | null = {},
  panel: Partial<RobotControlPanelProps> = {},
) {
  const onTargetChange = vi.fn()
  const onMoveStart = vi.fn()
  const onMoveStop = vi.fn()
  const onVelocityChange = vi.fn()
  let latest: Partial<RobotControlMoveTo> = moveTo ?? {}
  let latestPanel = panel
  const props = (
    m: Partial<RobotControlMoveTo> | null,
  ): RobotControlPanelProps => ({
    velocity: {
      translate: { value: 125, min: 1, max: 250 },
      rotate: { value: 0.1, min: 0.01, max: 1 },
    },
    onVelocityChange,
    onJogStart: vi.fn(),
    onJogStop: vi.fn(),
    moveTo:
      m === null
        ? undefined
        : {
            getCurrentPose: () => CURRENT_POSE,
            onTargetChange,
            state: "idle",
            onMoveStart,
            onMoveStop,
            ...m,
          },
    ...latestPanel,
  })
  const view = render(
    <I18nextProvider i18n={i18n}>
      <RobotControlPanel {...props(moveTo)} />
    </I18nextProvider>,
  )
  /** The app's side changed, e.g. the state of the move or the TCP */
  const rerender = (
    m: Partial<RobotControlMoveTo>,
    p: Partial<RobotControlPanelProps> = {},
  ) => {
    latest = { ...latest, ...m }
    latestPanel = { ...latestPanel, ...p }
    view.rerender(
      <I18nextProvider i18n={i18n}>
        <RobotControlPanel {...props(latest)} />
      </I18nextProvider>,
    )
  }
  return { onTargetChange, onMoveStart, onMoveStop, onVelocityChange, rerender }
}

const tab = (name: string) => screen.getByRole("tab", { name })
const coordinates = () =>
  screen.getByRole("textbox", {
    name: "Coordinates XYZ (mm) · Rotation vector (rad)",
  })
const button = (name: string) => screen.getByRole("button", { name })
const queryButton = (name: string) => screen.queryByRole("button", { name })
const useCurrentPose = () => button("Use current pose")
const moveButton = () =>
  screen.getByRole("button", { name: /^(Move to|Moving…|Stopping…)$/ })
const press = (element: HTMLElement) =>
  fireEvent.pointerDown(element, { button: 0, pointerId: 1 })
const release = (element: HTMLElement) =>
  fireEvent.pointerUp(element, { pointerId: 1 })
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const frame = (value: string) => ({
  options: [
    { id: "world", label: "World" },
    { id: "table", label: "Table" },
  ],
  value,
  onChange: vi.fn(),
})
const tcpSelect = (value: string) => ({
  options: [
    { id: "flange", label: "Flange" },
    { id: "gripper", label: "Gripper" },
  ],
  value,
  onChange: vi.fn(),
})
const LIVE_TEXT = "(539.9, 0, 895, -3.14, -0.04, 0.8)"

/** Type `text` into the field, as a whole, e.g. pasted */
function type(text: string, field: HTMLElement = coordinates()) {
  fireEvent.change(field, { target: { value: text } })
}
/** Type `text` and plan it at once with Enter, without the pause */
function enterPose(text: string, field: HTMLElement = coordinates()) {
  type(text, field)
  fireEvent.keyDown(field, { key: "Enter" })
}

/** Hold the Move to button until the move starts (after 200 ms) */
async function holdUntilStarted(onMoveStart: ReturnType<typeof vi.fn>) {
  press(moveButton())
  await waitFor(() => expect(onMoveStart).toHaveBeenCalledTimes(1))
}

describe("RobotControlPanel's Move to tab", () => {
  it("is there only when the app gives moveTo", () => {
    setup(null)
    expect(screen.queryByRole("tab", { name: "Move to" })).toBeNull()
  })

  it("fills the field with the current pose when Move to opens, and does not follow the robot", async () => {
    let pose: RobotControlPose = CURRENT_POSE
    setup({ getCurrentPose: () => pose })
    fireEvent.click(tab("Move to"))

    expect(coordinates()).toHaveValue(LIVE_TEXT)
    expect(coordinates()).not.toHaveAttribute("readonly")
    pose = { position: [540, 0, 900], orientation: [-3.14, -0.04, 0.8] }
    await sleep(50)
    expect(coordinates()).toHaveValue(LIVE_TEXT)

    for (const gone of [
      "Copy",
      "Edit pose",
      "Save pose edit",
      "Cancel",
      "Reset pose to previous one",
      "Plan the move again",
    ]) {
      expect(queryButton(gone)).toBeNull()
    }
    expect(useCurrentPose()).toBeEnabled()
    // RobotPad's hint, as its button gives it without a target
    expect(moveButton()).toHaveTextContent("Move to")
    expect(moveButton()).toBeDisabled()
    expect(screen.getByLabelText("Click and hold to move")).toContainElement(
      moveButton(),
    )
  })

  // RobotPad may open on Move to before the robot's state is there
  it("fills in the current pose once the app has one, if it had none when Move to opened", async () => {
    let pose: RobotControlPose | null = null
    setup({ getCurrentPose: () => pose })
    fireEvent.click(tab("Move to"))
    expect(coordinates()).toHaveValue("")

    pose = CURRENT_POSE
    await waitFor(() => expect(coordinates()).toHaveValue(LIVE_TEXT))
  })

  describe("once typing pauses", () => {
    const wait = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms)
      })
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it("plans a pose 500 ms after the last keystroke, as it was typed", () => {
      const { onTargetChange } = setup()
      fireEvent.click(tab("Move to"))

      type("(1,2,3,0,0,0)")
      wait(499)
      expect(onTargetChange).not.toHaveBeenCalled()
      wait(1)
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
      expect(coordinates()).toHaveValue("(1,2,3,0,0,0)")
    })

    it("plans what was typed last, once", () => {
      const { onTargetChange } = setup()
      fireEvent.click(tab("Move to"))

      type(OTHER_TEXT)
      wait(300)
      type(TARGET_TEXT)
      wait(499)
      expect(onTargetChange).not.toHaveBeenCalled()
      wait(1)
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    })

    it("says that the text is no pose only once typing pauses, and plans nothing", () => {
      const { onTargetChange } = setup()
      fireEvent.click(tab("Move to"))

      type("(1, 2")
      wait(499)
      expect(coordinates()).toHaveAccessibleDescription("")
      wait(1)
      expect(coordinates()).toHaveAccessibleDescription(INVALID)
      expect(onTargetChange).not.toHaveBeenCalled()
    })

    it("drops the plan once the text is no pose", () => {
      const { onTargetChange } = setup()
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)

      type("(1, 2")
      wait(500)
      expect(onTargetChange).toHaveBeenLastCalledWith(null)
    })

    it("plans at once on Enter, and again on Enter with the same text", () => {
      const { onTargetChange } = setup()
      fireEvent.click(tab("Move to"))

      type(TARGET_TEXT)
      fireEvent.keyDown(coordinates(), { key: "Enter" })
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      fireEvent.keyDown(coordinates(), { key: "Enter" })
      expect(onTargetChange).toHaveBeenCalledTimes(2)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
      wait(500)
      expect(onTargetChange).toHaveBeenCalledTimes(2)
    })

    it("keeps Move to off from the first keystroke until the shown text is planned", () => {
      const { onMoveStart } = setup({ state: "planned" })
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)
      expect(moveButton()).toBeEnabled()

      type("(1, 2, 3, 0, 0, 1)")
      expect(moveButton()).toBeDisabled()
      press(moveButton())
      wait(300)
      expect(onMoveStart).not.toHaveBeenCalled()
    })

    it("is ready again for the planned text, without planning it again", () => {
      const { onTargetChange } = setup({ state: "planned" })
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)

      type(OTHER_TEXT)
      type(TARGET_TEXT)
      expect(moveButton()).toBeDisabled()
      wait(500)
      expect(moveButton()).toBeEnabled()
      expect(onTargetChange).toHaveBeenCalledTimes(1)
    })

    it("plans once, in the new frame, when the frame changes while a check is pending", () => {
      const { onTargetChange, rerender } = setup({ frame: frame("world") })
      fireEvent.click(tab("Move to"))

      type(TARGET_TEXT)
      wait(200)
      rerender({ frame: frame("table") })
      wait(500)
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
      expect(coordinates()).toHaveValue(TARGET_TEXT)
    })

    it("plans the planned text again when the frame changed while it was typed back", () => {
      const { onTargetChange, rerender } = setup({ frame: frame("world") })
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)

      type(OTHER_TEXT)
      type(TARGET_TEXT)
      rerender({ frame: frame("table") })
      wait(500)
      expect(onTargetChange).toHaveBeenCalledTimes(2)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    })

    it("fills in where the robot is now on Use current pose, and drops the plan and the pending check", () => {
      let pose: RobotControlPose = CURRENT_POSE
      const { onTargetChange } = setup({
        getCurrentPose: () => pose,
        state: "planned",
      })
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)

      pose = { position: [600, 0, 895], orientation: [-3.14, -0.04, 0.8] }
      type("(1, 2, 3, 0, 0, 1)")
      fireEvent.click(useCurrentPose())
      expect(coordinates()).toHaveValue("(600, 0, 895, -3.14, -0.04, 0.8)")
      expect(onTargetChange).toHaveBeenLastCalledWith(null)
      expect(moveButton()).toBeDisabled()
      wait(500)
      expect(onTargetChange).toHaveBeenCalledTimes(2)
      expect(coordinates()).toHaveAccessibleDescription("")
    })

    // RobotPad: a saved pose is selected right after a pose was typed. The
    // selection is what the user did last, so the typed pose must not take
    // the trajectory back once its pause ends.
    it("does not plan what was typed before another flow took over, and says that Enter plans it", () => {
      const { onTargetChange, rerender } = setup({ handOvers: 0 })
      fireEvent.click(tab("Move to"))

      type(TARGET_TEXT)
      wait(200)
      rerender({ handOvers: 1 })
      expect(coordinates()).toHaveAccessibleDescription(NOT_PLANNED)
      wait(500)
      expect(onTargetChange).not.toHaveBeenCalled()
      expect(coordinates()).toHaveValue(TARGET_TEXT)
      expect(moveButton()).toBeDisabled()

      fireEvent.keyDown(coordinates(), { key: "Enter" })
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    })

    it("says that the text is no pose when another flow took over while it was typed", () => {
      const { onTargetChange, rerender } = setup({ handOvers: 0 })
      fireEvent.click(tab("Move to"))

      type("(1, 2")
      rerender({ handOvers: 1 })
      expect(coordinates()).toHaveAccessibleDescription(INVALID)
      wait(500)
      expect(onTargetChange).not.toHaveBeenCalled()
    })

    it("plans what is typed after another flow took over", () => {
      const { onTargetChange, rerender } = setup({ handOvers: 0 })
      fireEvent.click(tab("Move to"))

      rerender({ handOvers: 1 })
      expect(coordinates()).toHaveAccessibleDescription("")
      type(TARGET_TEXT)
      wait(500)
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    })
  })

  it("starts the move after 200 ms of holding, and a shorter click moves nothing", async () => {
    const { onMoveStart, onMoveStop } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)

    press(moveButton())
    await sleep(50)
    release(moveButton())
    await sleep(300)
    expect(onMoveStart).not.toHaveBeenCalled()
    expect(onMoveStop).not.toHaveBeenCalled()

    await holdUntilStarted(onMoveStart)
    expect(onMoveStart).toHaveBeenCalledWith(TARGET)
    release(moveButton())
    expect(onMoveStop).toHaveBeenCalledTimes(1)
  })

  it("waits while the app plans the target", () => {
    const { rerender } = setup()
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)

    rerender({ state: "planning" })
    expect(moveButton()).toBeDisabled()
    rerender({ state: "planned" })
    expect(moveButton()).toBeEnabled()
    expect(screen.getByLabelText("Click and hold to move")).toContainElement(
      moveButton(),
    )
  })

  it("says Moving… while the robot moves and Stopping… while it stops, and keeps the target when let go on the way", async () => {
    let pose: RobotControlPose = CURRENT_POSE
    const { onMoveStart, onMoveStop, onTargetChange, rerender } = setup({
      getCurrentPose: () => pose,
      state: "planned",
    })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)

    await holdUntilStarted(onMoveStart)
    rerender({ state: "moving" })
    expect(moveButton()).toHaveTextContent("Moving…")
    pose = { position: [200, 2, 3], orientation: [0, 0, 0] }
    release(moveButton())
    expect(onMoveStop).toHaveBeenCalledTimes(1)
    rerender({ state: "stopping" })
    expect(moveButton()).toHaveTextContent("Stopping…")
    expect(moveButton()).toBeDisabled()

    rerender({ state: "planned" })
    await sleep(50)
    expect(moveButton()).toHaveTextContent("Move to")
    expect(moveButton()).toBeEnabled()
    expect(coordinates()).toHaveValue(TARGET_TEXT)
    expect(onTargetChange).toHaveBeenCalledTimes(1)
  })

  it("stays held at the target, and keeps the typed pose after the robot arrived, with Move to off", async () => {
    let pose: RobotControlPose = CURRENT_POSE
    const { onMoveStart, onMoveStop, onTargetChange, rerender } = setup({
      getCurrentPose: () => pose,
      state: "planned",
    })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)

    await holdUntilStarted(onMoveStart)
    rerender({ state: "moving" })
    pose = { position: [1, 2, 3.2], orientation: [0, 0, 0] }
    await waitFor(() => expect(moveButton()).toBeDisabled())
    expect(moveButton()).toHaveTextContent("Moving…")
    expect(
      screen.getByLabelText("Robot is already at this pose"),
    ).toContainElement(moveButton())
    // Held on: the move goes on, the target stays
    expect(onMoveStop).not.toHaveBeenCalled()

    release(moveButton())
    expect(onMoveStop).toHaveBeenCalledTimes(1)
    rerender({ state: "stopping" })
    // The session drops its plan once the robot arrived
    rerender({ state: "idle" })
    await sleep(50)
    expect(coordinates()).toHaveValue(TARGET_TEXT)
    expect(onTargetChange).toHaveBeenCalledTimes(1)
    expect(onTargetChange).not.toHaveBeenCalledWith(null)
    expect(moveButton()).toHaveTextContent("Move to")
    expect(moveButton()).toBeDisabled()
    expect(
      screen.getByLabelText("Robot is already at this pose"),
    ).toContainElement(moveButton())
    expect(coordinates()).toHaveAccessibleDescription("")
  })

  it("cannot move to a pose the TCP is at already, and keeps it as typed", async () => {
    const { onMoveStart } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose("(539.94, 0, 895, -3.14, -0.04, 0.8)")

    await waitFor(() => expect(moveButton()).toBeDisabled())
    expect(
      screen.getByLabelText("Robot is already at this pose"),
    ).toContainElement(moveButton())
    press(moveButton())
    await sleep(300)
    expect(onMoveStart).not.toHaveBeenCalled()
    expect(coordinates()).toHaveValue("(539.94, 0, 895, -3.14, -0.04, 0.8)")
  })

  it("shows why the app cannot move there, with Move to off, and plans it again on Enter", () => {
    const { onTargetChange, rerender } = setup()
    fireEvent.click(tab("Move to"))
    enterPose("(5000, 2, 3, 0, 0, 0)")

    rerender({ state: "idle", error: "The current pose is not reachable." })
    expect(coordinates()).toHaveAccessibleDescription(
      "The current pose is not reachable.",
    )
    expect(moveButton()).toBeDisabled()

    fireEvent.keyDown(coordinates(), { key: "Enter" })
    expect(onTargetChange).toHaveBeenCalledTimes(2)
    expect(onTargetChange).toHaveBeenLastCalledWith({
      position: [5000, 2, 3],
      orientation: [0, 0, 0],
    })
    expect(coordinates()).toHaveValue("(5000, 2, 3, 0, 0, 0)")
  })

  // Typing a pose moves nothing, so it stays possible while the robot may
  // not move. The field says why Move to will not, once a pose is typed.
  describe("while the robot may not move", () => {
    const REASON = "The robot must be activated first"

    it("says why once something is typed, after what is wrong with the text, and still plans the typed target", () => {
      const { onTargetChange, rerender } = setup({ notMoveableReason: REASON })
      fireEvent.click(tab("Move to"))
      // The current pose is no target: nothing to say of it
      expect(coordinates()).toHaveAccessibleDescription("")

      type("(1, 2")
      expect(coordinates()).toHaveAccessibleDescription(REASON)
      fireEvent.keyDown(coordinates(), { key: "Enter" })
      expect(coordinates()).toHaveAccessibleDescription(INVALID)

      enterPose(TARGET_TEXT)
      expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
      expect(coordinates()).toHaveAccessibleDescription(REASON)
      // Off, whatever the app says of the plan
      rerender({ state: "planned" })
      expect(moveButton()).toBeDisabled()

      rerender({ notMoveableReason: null })
      expect(coordinates()).toHaveAccessibleDescription("")
      expect(moveButton()).toBeEnabled()
    })

    it("says why when the robot stops being moveable while a pose is typed, until Use current pose", () => {
      const { rerender } = setup()
      fireEvent.click(tab("Move to"))
      type("(1, 2, 3")
      expect(coordinates()).toHaveAccessibleDescription("")

      rerender({ notMoveableReason: REASON })
      expect(coordinates()).toHaveAccessibleDescription(REASON)
      expect(coordinates()).not.toHaveAttribute("readonly")

      fireEvent.click(useCurrentPose())
      expect(coordinates()).toHaveAccessibleDescription("")
    })

    // The reason for a target is the app's word on that one pose
    it("says nothing of the planned target's own reason while another pose is typed", () => {
      const { rerender } = setup()
      fireEvent.click(tab("Move to"))
      enterPose("(5000, 2, 3, 0, 0, 0)")
      rerender({ error: "The current pose is not reachable." })
      expect(coordinates()).toHaveAccessibleDescription(
        "The current pose is not reachable.",
      )

      type(TARGET_TEXT)
      expect(coordinates()).toHaveAccessibleDescription("")
    })

    it("stops a held move, and says why", async () => {
      const { onMoveStart, onMoveStop, rerender } = setup({ state: "planned" })
      fireEvent.click(tab("Move to"))
      enterPose(TARGET_TEXT)
      await holdUntilStarted(onMoveStart)
      rerender({ state: "moving" })

      rerender({ notMoveableReason: REASON })
      expect(onMoveStop).toHaveBeenCalledTimes(1)
      expect(coordinates()).toHaveAccessibleDescription(REASON)
    })
  })

  // RobotPad: a saved pose gets selected and takes the trajectory. The tab
  // still shows its target, and its button moved nowhere, without a word.
  it("says when the app dropped the plan of the target it shows, and that Enter plans it again", () => {
    const { onTargetChange, rerender } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    expect(coordinates()).toHaveAccessibleDescription("")

    rerender({ state: "idle" })
    expect(coordinates()).toHaveAccessibleDescription(NOT_PLANNED)
    expect(moveButton()).toBeDisabled()
    // The target stays, so it need not be typed again
    expect(coordinates()).toHaveValue(TARGET_TEXT)

    fireEvent.keyDown(coordinates(), { key: "Enter" })
    expect(onTargetChange).toHaveBeenCalledTimes(2)
    expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    // Said until the app plans it
    expect(coordinates()).toHaveAccessibleDescription(NOT_PLANNED)

    rerender({ state: "planning" })
    expect(coordinates()).toHaveAccessibleDescription("")
    rerender({ state: "planned" })
    expect(moveButton()).toBeEnabled()
  })

  it("does not call a target dropped that the app has not planned yet", () => {
    const { rerender } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    rerender({ state: "idle" })
    expect(coordinates()).toHaveAccessibleDescription(NOT_PLANNED)

    // Another target, and the app has yet to say that it plans it
    enterPose(OTHER_TEXT)
    expect(coordinates()).toHaveAccessibleDescription("")
  })

  it("does not call a target dropped that the robot stands at: there is no move to plan", async () => {
    let pose: RobotControlPose = CURRENT_POSE
    const { rerender } = setup({
      getCurrentPose: () => pose,
      state: "planned",
    })
    fireEvent.click(tab("Move to"))
    enterPose("(539.94, 0, 895, -3.14, -0.04, 0.8)")
    await waitFor(() => expect(moveButton()).toBeDisabled())

    rerender({ state: "idle" })
    expect(coordinates()).toHaveAccessibleDescription("")

    // Jogged away from it, the target is one to move to again
    pose = { position: [600, 0, 895], orientation: [-3.14, -0.04, 0.8] }
    await waitFor(() =>
      expect(coordinates()).toHaveAccessibleDescription(NOT_PLANNED),
    )
  })

  it("shows the current pose again when another tab is chosen, and stops a held move", async () => {
    const { onMoveStart, onMoveStop, onTargetChange } = setup({
      state: "planned",
    })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    await holdUntilStarted(onMoveStart)

    fireEvent.click(tab("Translate"))
    expect(onMoveStop).toHaveBeenCalledTimes(1)
    expect(onTargetChange).toHaveBeenLastCalledWith(null)

    fireEvent.click(tab("Move to"))
    expect(coordinates()).toHaveValue(LIVE_TEXT)
  })

  it("cannot move to the planned target while another pose is typed", async () => {
    const { onMoveStart } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)

    type(OTHER_TEXT)
    expect(moveButton()).toBeDisabled()
    press(moveButton())
    await sleep(300)
    expect(onMoveStart).not.toHaveBeenCalled()
  })

  it("stops a held move on the first keystroke", async () => {
    const { onMoveStart, onMoveStop } = setup({ state: "planned" })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    await holdUntilStarted(onMoveStart)

    type("(1, 2, 3, 0, 0, 0")
    expect(onMoveStop).toHaveBeenCalledTimes(1)
  })

  it("plans the typed numbers again in the new frame and for the new TCP", () => {
    const { onTargetChange, rerender } = setup(
      { frame: frame("world"), state: "planned" },
      { tcp: tcpSelect("flange") },
    )
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    // The app's other changes keep it
    rerender({ state: "planned", frame: frame("world") })
    expect(onTargetChange).toHaveBeenCalledTimes(1)

    rerender({ frame: frame("table") })
    expect(onTargetChange).toHaveBeenCalledTimes(2)
    expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    expect(coordinates()).toHaveValue(TARGET_TEXT)

    rerender({}, { tcp: tcpSelect("gripper") })
    expect(onTargetChange).toHaveBeenCalledTimes(3)
    expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    expect(coordinates()).toHaveValue(TARGET_TEXT)
  })

  it("fills in the current pose of the new frame when nothing was typed", () => {
    let pose: RobotControlPose = CURRENT_POSE
    const { onTargetChange, rerender } = setup({
      getCurrentPose: () => pose,
      frame: frame("world"),
    })
    fireEvent.click(tab("Move to"))

    pose = { position: [10, 20, 30], orientation: [0, 0, 0] }
    rerender({ frame: frame("table") })
    expect(coordinates()).toHaveValue("(10, 20, 30, 0, 0, 0)")
    expect(onTargetChange).not.toHaveBeenCalled()
  })

  it("stops a held move before it plans the target again on a new frame, and before it drops it on another tab", async () => {
    const calls: string[] = []
    const { onMoveStart, rerender } = setup({
      state: "planned",
      frame: frame("world"),
      onTargetChange: (pose) => calls.push(pose ? "target" : "no target"),
      onMoveStop: () => calls.push("stop"),
    })
    fireEvent.click(tab("Move to"))
    enterPose(TARGET_TEXT)
    await holdUntilStarted(onMoveStart)
    rerender({ frame: frame("table") })
    expect(calls).toEqual(["target", "stop", "target"])

    press(moveButton())
    await waitFor(() => expect(onMoveStart).toHaveBeenCalledTimes(2))
    fireEvent.click(tab("Translate"))
    expect(calls.slice(-2)).toEqual(["stop", "no target"])
  })

  it("moves with the translation velocity", () => {
    const { onVelocityChange } = setup()
    fireEvent.click(tab("Move to"))

    const field = screen.getByRole("textbox", { name: "Velocity" })
    expect(field).toHaveValue("125")
    expect(screen.getByText("mm/s")).toBeVisible()
    fireEvent.change(screen.getByRole("slider", { name: "Velocity" }), {
      target: { value: 200 },
    })
    expect(onVelocityChange).toHaveBeenLastCalledWith("translate", 200)
    fireEvent.change(field, { target: { value: "30" } })
    fireEvent.keyDown(field, { key: "Enter" })
    expect(onVelocityChange).toHaveBeenLastCalledWith("translate", 30)
  })

  it("shows the TCP and the frame the pose is relative to", () => {
    setup({ frame: frame("world") }, { tcp: tcpSelect("flange") })
    fireEvent.click(tab("Move to"))

    expect(screen.getByRole("combobox", { name: "TCP" })).toHaveTextContent(
      "Flange",
    )
    expect(screen.getByRole("combobox", { name: "Frame" })).toHaveTextContent(
      "World",
    )
  })

  it("takes no typing and moves nothing while disabled", () => {
    const { onTargetChange } = setup({ state: "planned" }, { disabled: true })
    fireEvent.click(tab("Move to"))

    expect(coordinates()).toHaveAttribute("readonly")
    expect(useCurrentPose()).toBeDisabled()
    fireEvent.keyDown(coordinates(), { key: "Enter" })
    expect(onTargetChange).not.toHaveBeenCalled()
  })
})

describe("RobotControlPanel's Move to tab with joint values as the target", () => {
  const JOINTS = [0.1, -1.2, 1.3, 0, 1.5708, 0]
  const JOINT_TARGET = { joints: [0.1, -1.2, 1.3, 0, 1.5708, 0.5] }
  const JOINT_TEXT = "[0.1, -1.2, 1.3, 0, 1.5708, 0.5]"
  const jointPositions = (unit: string) =>
    screen.getByRole("textbox", { name: `Joint positions (${unit})` })
  const velocityField = () => screen.getByRole("textbox", { name: "Velocity" })

  /** The Joint tab of an app: 10 °/s, of 1 to 60 °/s */
  function jointsTab(
    overrides: Partial<RobotControlPanelProps["joints"]> = {},
  ) {
    const onVelocityChange = vi.fn()
    return {
      onVelocityChange,
      joints: {
        joints: JOINTS.map((value) => ({ value, min: -3, max: 3 })),
        velocity: {
          value: Math.PI / 18,
          min: Math.PI / 180,
          max: Math.PI / 3,
        },
        onVelocityChange,
        onJogStart: vi.fn(),
        onJogStop: vi.fn(),
        ...overrides,
      },
    }
  }

  it("takes joint values in square brackets as the target, and moves to them while the button is held", async () => {
    const { onTargetChange, onMoveStart, rerender } = setup({
      getCurrentJoints: () => JOINTS,
    })
    fireEvent.click(tab("Move to"))
    // The field shows the TCP's pose, as without joints
    expect(coordinates()).toHaveValue(LIVE_TEXT)

    enterPose(" [0.1, -1.2, 1.3, 0, 1.5708, 0.50001] ")
    expect(onTargetChange).toHaveBeenLastCalledWith({
      joints: [0.1, -1.2, 1.3, 0, 1.5708, 0.50001],
    })
    // As typed: the field is the user's
    expect(coordinates()).toHaveValue(" [0.1, -1.2, 1.3, 0, 1.5708, 0.50001] ")

    rerender({ state: "planned" })
    await holdUntilStarted(onMoveStart)
    expect(onMoveStart).toHaveBeenCalledWith({
      joints: [0.1, -1.2, 1.3, 0, 1.5708, 0.50001],
    })
  })

  it("still reads a pose in parentheses, and numbers without brackets, as a pose of the TCP", () => {
    const { onTargetChange } = setup({ getCurrentJoints: () => JOINTS })
    fireEvent.click(tab("Move to"))

    enterPose(TARGET_TEXT)
    expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
    enterPose("1, 2, 3, 0, 0, 0")
    expect(onTargetChange).toHaveBeenCalledTimes(2)
    expect(onTargetChange).toHaveBeenLastCalledWith(TARGET)
  })

  it("says that joint values for another number of joints are no target", () => {
    const { onTargetChange } = setup({ getCurrentJoints: () => JOINTS })
    fireEvent.click(tab("Move to"))

    enterPose("[0.1, -1.2, 1.3]")
    expect(coordinates()).toHaveAccessibleDescription(INVALID)
    expect(onTargetChange).not.toHaveBeenCalled()

    enterPose(JOINT_TEXT)
    expect(coordinates()).toHaveAttribute("aria-invalid", "false")
    expect(onTargetChange).toHaveBeenLastCalledWith(JOINT_TARGET)
  })

  it("takes no joint values from an app that gives no joints", () => {
    const { onTargetChange } = setup()
    fireEvent.click(tab("Move to"))

    enterPose(JOINT_TEXT)
    expect(coordinates()).toHaveAccessibleDescription(INVALID)
    expect(onTargetChange).not.toHaveBeenCalled()
  })

  it("cannot move to joint values the robot stands at, and keeps them after a move that got there", async () => {
    let joints = JOINTS
    const { onMoveStart, onTargetChange, rerender } = setup({
      getCurrentJoints: () => joints,
      state: "planned",
    })
    fireEvent.click(tab("Move to"))
    // Where the robot stands, within a thousandth
    enterPose("[0.1005, -1.2, 1.3, 0, 1.5708, 0]")
    await waitFor(() => expect(moveButton()).toBeDisabled())
    expect(
      screen.getByLabelText("Robot is already at this pose"),
    ).toContainElement(moveButton())

    enterPose(JOINT_TEXT)
    await waitFor(() => expect(moveButton()).toBeEnabled())
    await holdUntilStarted(onMoveStart)
    rerender({ state: "moving" })
    joints = [0.1, -1.2, 1.3, 0, 1.5708, 0.4995]
    await waitFor(() => expect(moveButton()).toBeDisabled())

    release(moveButton())
    rerender({ state: "idle" })
    await sleep(50)
    expect(coordinates()).toHaveValue(JOINT_TEXT)
    expect(onTargetChange).not.toHaveBeenCalledWith(null)
  })

  it("shows the velocity that the move to its target has: of the Joint tab for joint values, of Translate for a pose", () => {
    const { joints, onVelocityChange: onJointVelocityChange } = jointsTab()
    const { onVelocityChange } = setup(
      { getCurrentJoints: () => JOINTS },
      { joints },
    )
    fireEvent.click(tab("Move to"))
    expect(velocityField()).toHaveValue("125")
    expect(screen.getByText("mm/s")).toBeVisible()

    enterPose(JOINT_TEXT)
    expect(velocityField()).toHaveValue("10")
    expect(screen.getByText("°/s")).toBeVisible()
    fireEvent.change(velocityField(), { target: { value: "45" } })
    fireEvent.keyDown(velocityField(), { key: "Enter" })
    expect(onJointVelocityChange).toHaveBeenLastCalledWith(
      expect.closeTo(Math.PI / 4, 10),
    )
    expect(onVelocityChange).not.toHaveBeenCalled()

    enterPose(TARGET_TEXT)
    expect(velocityField()).toHaveValue("125")
    fireEvent.change(velocityField(), { target: { value: "30" } })
    fireEvent.keyDown(velocityField(), { key: "Enter" })
    expect(onVelocityChange).toHaveBeenLastCalledWith("translate", 30)
  })

  it("moves to joint values with the rotation velocity when the app has no Joint tab", () => {
    const { onVelocityChange } = setup({ getCurrentJoints: () => JOINTS })
    fireEvent.click(tab("Move to"))

    enterPose(JOINT_TEXT)
    // 0.1 rad/s
    expect(velocityField()).toHaveValue("5.73")
    fireEvent.change(velocityField(), { target: { value: "45" } })
    fireEvent.keyDown(velocityField(), { key: "Enter" })
    expect(onVelocityChange).toHaveBeenLastCalledWith(
      "rotate",
      expect.closeTo(Math.PI / 4, 10),
    )
  })

  describe("of a robot that takes no TCP poses", () => {
    it("fills in the joints when Move to opens, and takes joint values with or without brackets, but no pose", async () => {
      let joints = JOINTS
      const { onTargetChange } = setup(
        { getCurrentPose: () => null, getCurrentJoints: () => joints },
        { cartesian: false, ...jointsTab() },
      )
      fireEvent.click(tab("Move to"))

      const field = () => jointPositions("rad")
      expect(field()).toHaveValue("[0.1, -1.2, 1.3, 0, 1.5708, 0]")
      joints = [0.2, -1.2, 1.3, 0, 1.5708, 0]
      await sleep(50)
      expect(field()).toHaveValue("[0.1, -1.2, 1.3, 0, 1.5708, 0]")
      // The velocity of the Joint tab from the start
      expect(velocityField()).toHaveValue("10")

      enterPose(TARGET_TEXT, field())
      expect(field()).toHaveAccessibleDescription(INVALID)
      expect(onTargetChange).not.toHaveBeenCalled()

      enterPose("0.1, -1.2, 1.3, 0, 1.5708, 0.5", field())
      expect(onTargetChange).toHaveBeenLastCalledWith(JOINT_TARGET)
      expect(field()).toHaveValue("0.1, -1.2, 1.3, 0, 1.5708, 0.5")
    })

    it("shows a linear axis in mm, and its velocity in mm/s", () => {
      const { joints, onVelocityChange } = jointsTab({
        joints: [{ value: 250, min: 0, max: 1000 }],
        linear: true,
        velocity: { value: 100, min: 1, max: 250 },
      })
      const { onTargetChange } = setup(
        { getCurrentPose: () => null, getCurrentJoints: () => [250] },
        { cartesian: false, joints },
      )
      fireEvent.click(tab("Move to"))

      expect(jointPositions("mm")).toHaveValue("[250]")
      expect(velocityField()).toHaveValue("100")
      expect(screen.getByText("mm/s")).toBeVisible()
      fireEvent.change(velocityField(), { target: { value: "30" } })
      fireEvent.keyDown(velocityField(), { key: "Enter" })
      expect(onVelocityChange).toHaveBeenLastCalledWith(30)

      enterPose("400.5", jointPositions("mm"))
      expect(onTargetChange).toHaveBeenLastCalledWith({ joints: [400.5] })
    })
  })
})

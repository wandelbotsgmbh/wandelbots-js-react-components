import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { I18nextProvider } from "react-i18next"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { i18n } from "../../i18n/config"
import type { OrientationFormat } from "../currentPoseBar/orientationFormat"
import {
  type RobotControlMoveTo,
  RobotControlPanel,
  type RobotControlPanelProps,
  type RobotControlPose,
} from "./RobotControlPanel"

// The orientation format of the Move to tab: the gear next to Target pose

const RADIANS: OrientationFormat = {
  type: "rotationVector",
  angleUnit: "rad",
  eulerConvention: "EULER_ANGLES_EXTRINSIC_XYZ",
}
const DEGREES: OrientationFormat = { ...RADIANS, angleUnit: "deg" }
const EULER_DEGREES: OrientationFormat = { ...DEGREES, type: "eulerAngles" }
const QUATERNION: OrientationFormat = { ...RADIANS, type: "quaternion" }

const CURRENT_POSE: RobotControlPose = {
  position: [539.94, 0, 895],
  orientation: [0, 0, Math.PI / 2],
}

/** What the app gives the panel, and what it hears; Move to is open */
function setup(
  panel: Partial<RobotControlPanelProps> = {},
  moveTo: Partial<RobotControlMoveTo> = {},
) {
  const onTargetChange = vi.fn()
  const onMoveStart = vi.fn()
  const onOrientationFormatChange = vi.fn()
  let given = panel
  let givenMoveTo = moveTo
  const element = () => (
    <I18nextProvider i18n={i18n}>
      <RobotControlPanel
        tab="moveTo"
        velocity={{
          translate: { value: 125, min: 1, max: 250 },
          rotate: { value: 0.1, min: 0.01, max: 1 },
        }}
        onVelocityChange={vi.fn()}
        onJogStart={vi.fn()}
        onJogStop={vi.fn()}
        onOrientationFormatChange={onOrientationFormatChange}
        moveTo={{
          getCurrentPose: () => CURRENT_POSE,
          onTargetChange,
          state: "idle",
          onMoveStart,
          onMoveStop: vi.fn(),
          ...givenMoveTo,
        }}
        {...given}
      />
    </I18nextProvider>
  )
  const view = render(element())
  const rerender = (
    p: Partial<RobotControlPanelProps>,
    m: Partial<RobotControlMoveTo> = {},
  ) => {
    given = { ...given, ...p }
    givenMoveTo = { ...givenMoveTo, ...m }
    view.rerender(element())
  }
  return { onTargetChange, onMoveStart, onOrientationFormatChange, rerender }
}

const field = () =>
  screen.getByRole("textbox", { name: /^Coordinates/, hidden: true })
const gear = () =>
  screen.getByRole("button", { name: "Orientation format settings" })
const type = (text: string) =>
  fireEvent.change(field(), { target: { value: text } })
function enter(text: string) {
  type(text)
  fireEvent.keyDown(field(), { key: "Enter" })
}
const dialog = () =>
  screen.queryByRole("dialog", { name: "Orientation format" })

/** Chooses in the open Orientation format */
function choose(name: string, option: string) {
  fireEvent.mouseDown(
    within(dialog() as HTMLElement).getByRole("combobox", { name }),
  )
  fireEvent.click(
    within(screen.getByRole("listbox")).getByRole("option", { name: option }),
  )
}

/** A turn about Z, as the app gets it: a rotation vector in rad */
const aboutZ = (angle: number) => [
  expect.closeTo(0, 6),
  expect.closeTo(0, 6),
  expect.closeTo(angle, 4),
]

describe("the orientation format of the Move to tab", () => {
  it("is chosen with the gear, and the field and its label follow it", () => {
    const { onOrientationFormatChange, onTargetChange } = setup()
    expect(field()).toHaveValue("(539.9, 0, 895, 0, 0, 1.5708)")

    fireEvent.click(gear())
    choose("Angle unit", "Degrees")
    expect(field()).toHaveValue("(539.9, 0, 895, 0, 0, 90)")
    expect(field()).toHaveAccessibleName(
      "Coordinates XYZ (mm) · Rotation vector (°)",
    )
    expect(onOrientationFormatChange).toHaveBeenLastCalledWith(DEGREES)

    choose("Format", "Euler angles")
    expect(field()).toHaveValue("(539.9, 0, 895, 0, 0, 90)")
    expect(field()).toHaveAccessibleName(
      "Coordinates XYZ (mm) · Euler extrinsic XYZ (°)",
    )

    choose("Format", "Quaternion")
    expect(field()).toHaveValue("(539.9, 0, 895, 0, 0, 0.7071, 0.7071)")
    expect(field()).toHaveAccessibleName(
      "Coordinates XYZ (mm) · Quaternion XYZW",
    )

    // The current pose in other numbers is no target
    expect(onTargetChange).not.toHaveBeenCalled()
  })

  it("is how a typed pose is read", () => {
    const { onTargetChange, rerender } = setup({
      orientationFormat: EULER_DEGREES,
    })

    enter("(1, 2, 3, 0, 0, 90)")
    expect(onTargetChange).toHaveBeenLastCalledWith({
      position: [1, 2, 3],
      orientation: aboutZ(Math.PI / 2),
    })

    rerender({ orientationFormat: QUATERNION })
    enter("(1, 2, 3, 0, 0, 1, 0)")
    expect(onTargetChange).toHaveBeenLastCalledWith({
      position: [1, 2, 3],
      orientation: aboutZ(Math.PI),
    })
    enter("(1, 2, 3, 0, 0, 1)")
    expect(field()).toHaveAccessibleDescription(
      "Please enter valid pose coordinates.",
    )
    expect(onTargetChange).toHaveBeenLastCalledWith(null)
  })

  it("keeps the planned target, in other numbers, when it changes", async () => {
    const { onTargetChange, onMoveStart, rerender } = setup({
      orientationFormat: RADIANS,
    })
    enter("(1.234, 2, 3, 0, 0, 0.5)")
    rerender({}, { state: "planned" })
    expect(onTargetChange).toHaveBeenCalledTimes(1)
    const [target] = onTargetChange.mock.lastCall ?? []

    rerender({ orientationFormat: DEGREES })
    // The position keeps the digits that were typed
    expect(field()).toHaveValue("(1.234, 2, 3, 0, 0, 28.65)")
    expect(onTargetChange).toHaveBeenCalledTimes(1)

    const moveButton = screen.getByRole("button", { name: "Move to" })
    expect(moveButton).toBeEnabled()
    fireEvent.pointerDown(moveButton, { button: 0, pointerId: 1 })
    await vi.waitFor(() => expect(onMoveStart).toHaveBeenCalledWith(target))
    fireEvent.pointerUp(moveButton, { pointerId: 1 })
  })

  it("shows the same numbers again when it is changed back", () => {
    const { rerender } = setup({ orientationFormat: RADIANS })
    enter("(1, 2, 3, 0.1718, -0.0335, -0.1784)")

    for (const other of [DEGREES, EULER_DEGREES, QUATERNION, RADIANS]) {
      rerender({ orientationFormat: other })
    }
    expect(field()).toHaveValue("(1, 2, 3, 0.1718, -0.0335, -0.1784)")
  })

  it("reads a text that was no pose before in the new format", () => {
    const { onTargetChange, rerender } = setup({ orientationFormat: RADIANS })
    enter("(1, 2, 3, 0, 0, 1, 0)")
    expect(onTargetChange).not.toHaveBeenCalled()

    rerender({ orientationFormat: QUATERNION })
    expect(field()).toHaveValue("(1, 2, 3, 0, 0, 1, 0)")
    expect(onTargetChange).toHaveBeenLastCalledWith({
      position: [1, 2, 3],
      orientation: aboutZ(Math.PI),
    })
  })

  it("leaves joint values as they are typed", () => {
    const joints = [0, 0, 0, 0, 0, 0]
    const { onTargetChange, rerender } = setup(
      { orientationFormat: RADIANS },
      { getCurrentJoints: () => joints },
    )
    enter("[0, 0, 0, 0, 0, 1.5]")

    rerender({ orientationFormat: DEGREES })
    expect(field()).toHaveValue("[0, 0, 0, 0, 0, 1.5]")
    expect(onTargetChange).toHaveBeenCalledTimes(1)
  })

  it("fills in the current pose in the chosen format", () => {
    setup({ orientationFormat: DEGREES })
    enter("(1, 2, 3, 0, 0, 10)")

    fireEvent.click(screen.getByRole("button", { name: "Use current pose" }))
    expect(field()).toHaveValue("(539.9, 0, 895, 0, 0, 90)")
  })

  it("closes while the panel is disabled, and does not open again by itself", async () => {
    const { rerender } = setup()
    fireEvent.click(gear())
    expect(dialog()).toBeVisible()

    rerender({ disabled: true })
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(gear()).toBeDisabled()

    rerender({ disabled: false })
    expect(gear()).toBeEnabled()
    expect(dialog()).toBeNull()
  })

  it("is not there for a robot that takes no TCP poses", () => {
    setup(
      { cartesian: false },
      { getCurrentPose: () => null, getCurrentJoints: () => [250] },
    )

    expect(
      screen.queryByRole("button", { name: "Orientation format settings" }),
    ).toBeNull()
  })

  describe("while a pose is typed", () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it("does not make the typed numbers another pose", () => {
      const { onTargetChange, rerender } = setup({
        orientationFormat: EULER_DEGREES,
      })
      type("(1, 2, 3, 0, 0, 90)")

      // Typing has not paused yet
      rerender({ orientationFormat: RADIANS })
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      expect(field()).toHaveValue("(1, 2, 3, 0, 0, 1.5708)")
      expect(onTargetChange).toHaveBeenCalledTimes(1)
      expect(onTargetChange).toHaveBeenLastCalledWith({
        position: [1, 2, 3],
        orientation: aboutZ(Math.PI / 2),
      })
    })
  })
})

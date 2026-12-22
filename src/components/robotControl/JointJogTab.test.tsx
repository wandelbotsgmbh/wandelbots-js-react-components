import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react"
import { I18nextProvider } from "react-i18next"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest"
import { i18n } from "../../i18n/config"
import {
  RobotControlPanel,
  type RobotControlJoints,
  type RobotControlPanelProps,
} from "./RobotControlPanel"

// Every element is 200 px wide from x = 300: a joint slider's track spans
// its limits (-2 to +2 rad) over it, so x = 450 is +1 rad
const TRACK_LEFT = 300
const TRACK_WIDTH = 200
const xOf = (value: number) => TRACK_LEFT + ((value + 2) / 4) * TRACK_WIDTH

let boundingRect: MockInstance | undefined

beforeEach(() => {
  boundingRect = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockReturnValue({
      left: TRACK_LEFT,
      top: 0,
      right: TRACK_LEFT + TRACK_WIDTH,
      bottom: 20,
      width: TRACK_WIDTH,
      height: 20,
      x: TRACK_LEFT,
      y: 0,
      toJSON: () => ({}),
    })
})

// Only this spy: restoring all mocks would also undo the ResizeObserver of
// the test setup, which the panel's tabs need
afterEach(() => {
  boundingRect?.mockRestore()
})

function setup(
  joints: Partial<RobotControlJoints> | null = {},
  panel: Partial<RobotControlPanelProps> = {},
) {
  const onJogStart = vi.fn()
  const onJogStop = vi.fn()
  const onVelocityChange = vi.fn()
  const onAngleUnitChange = vi.fn()
  const props: RobotControlPanelProps = {
    onAngleUnitChange,
    velocity: {
      translate: { value: 125, min: 1, max: 250 },
      rotate: { value: 0.1, min: 0.01, max: 1 },
    },
    onVelocityChange: vi.fn(),
    onJogStart: vi.fn(),
    onJogStop: vi.fn(),
    joints:
      joints === null
        ? undefined
        : {
            joints: [
              { value: 0, min: -2, max: 2, name: "Base" },
              { value: 0, min: -2, max: 2, name: "Shoulder" },
            ],
            // 50 °/s, of 1 to 60 °/s
            velocity: {
              value: (50 * Math.PI) / 180,
              min: Math.PI / 180,
              max: Math.PI / 3,
            },
            onVelocityChange,
            onJogStart,
            onJogStop,
            ...joints,
          },
    ...panel,
  }
  render(
    <I18nextProvider i18n={i18n}>
      <RobotControlPanel {...props} />
    </I18nextProvider>,
  )
  return { onJogStart, onJogStop, onVelocityChange, onAngleUnitChange }
}

const jointTab = () => screen.getByRole("tab", { name: "Joint" })
const joint = (name: string) => screen.getByRole("slider", { name })
const press = (element: HTMLElement, x: number, pointerId = 1) =>
  fireEvent.pointerDown(element, {
    button: 0,
    buttons: 1,
    pointerId,
    pointerType: "mouse",
    clientX: x,
  })
const move = (element: HTMLElement, x: number, pointerId = 1) =>
  fireEvent.pointerMove(element, {
    buttons: 1,
    pointerId,
    pointerType: "mouse",
    clientX: x,
  })
/** Grabs the knob of a joint at 0 and drags it to x, still holding it */
const drag = (element: HTMLElement, x: number) => {
  press(element, xOf(0))
  move(element, x)
}
const release = (element: HTMLElement, pointerId = 1) =>
  fireEvent.pointerUp(element, { pointerId })

describe("RobotControlPanel's Joint tab", () => {
  it("is there only when the app gives the joints", () => {
    setup(null)
    expect(screen.queryByRole("tab", { name: "Joint" })).toBeNull()
  })

  it("shows a slider per joint, named J1, J2, … and what the joint is", () => {
    setup()
    fireEvent.click(jointTab())

    expect(joint("J1 Base")).toBeVisible()
    expect(joint("J2 Shoulder")).toBeVisible()
    // No jog controls of the other tabs
    expect(screen.queryByRole("button", { name: "Jog X+" })).toBeNull()
  })

  it("jogs the joint whose knob is dragged, toward the drag, until it is let go", () => {
    const { onJogStart, onJogStop } = setup()
    fireEvent.click(jointTab())

    drag(joint("J2 Shoulder"), xOf(1))
    expect(onJogStart).toHaveBeenCalledWith(1, "+")
    release(joint("J2 Shoulder"))
    expect(onJogStop).toHaveBeenCalledTimes(1)
  })

  it("jogs one joint at a time: a second finger on another joint jogs nothing, and the others show as unavailable", () => {
    const { onJogStart, onJogStop } = setup()
    fireEvent.click(jointTab())

    // Two fingers on the two knobs, dragged in the same frame: the second
    // drags before the panel re-renders, while J2 still shows as available
    const finger = (
      kind: "pointerDown" | "pointerMove",
      name: string,
      x: number,
      pointerId: number,
    ) =>
      createEvent[kind](joint(name), {
        button: 0,
        buttons: 1,
        pointerId,
        pointerType: "touch",
        clientX: x,
      })
    act(() => {
      fireEvent(joint("J1 Base"), finger("pointerDown", "J1 Base", xOf(0), 1))
      fireEvent(
        joint("J2 Shoulder"),
        finger("pointerDown", "J2 Shoulder", xOf(0), 2),
      )
      fireEvent(joint("J1 Base"), finger("pointerMove", "J1 Base", xOf(1), 1))
      fireEvent(
        joint("J2 Shoulder"),
        finger("pointerMove", "J2 Shoulder", xOf(-1), 2),
      )
    })

    expect(onJogStart.mock.calls).toEqual([[0, "+"]])
    expect(joint("J2 Shoulder")).toHaveAttribute("aria-disabled", "true")
    expect(joint("J1 Base")).not.toHaveAttribute("aria-disabled")

    // The ignored finger lets go: the jogging joint goes on
    release(joint("J2 Shoulder"), 2)
    expect(onJogStop).not.toHaveBeenCalled()
  })

  it("stops a joint jog when the tab changes", () => {
    const { onJogStop } = setup()
    fireEvent.click(jointTab())

    drag(joint("J1 Base"), xOf(1))
    fireEvent.click(screen.getByRole("tab", { name: "Translate" }))

    expect(onJogStop).toHaveBeenCalledTimes(1)
  })

  it("shows the joint velocity in °/s and reports a change in rad/s", () => {
    const { onVelocityChange } = setup()
    fireEvent.click(jointTab())

    const field = screen.getByRole("textbox", { name: "Velocity" })
    expect(field).toHaveValue("50")
    expect(screen.getByText("°/s")).toBeVisible()
    fireEvent.change(screen.getByRole("slider", { name: "Velocity" }), {
      target: { value: 20 },
    })
    expect(onVelocityChange).toHaveBeenLastCalledWith(
      expect.closeTo(Math.PI / 9, 10),
    )
    fireEvent.change(field, { target: { value: "45" } })
    fireEvent.keyDown(field, { key: "Enter" })
    expect(onVelocityChange).toHaveBeenLastCalledWith(
      expect.closeTo(Math.PI / 4, 10),
    )
  })

  it("shows linear axes and their velocity in mm and mm/s", () => {
    setup({
      linear: true,
      joints: [{ value: 250, min: 0, max: 1000 }],
      velocity: { value: 100, min: 1, max: 250 },
    })
    fireEvent.click(jointTab())

    expect(screen.getByRole("textbox", { name: "Velocity" })).toHaveValue("100")
    expect(screen.getByText("mm/s")).toBeVisible()
    expect(joint("J1")).toHaveAttribute("aria-valuetext", "250.0 mm")
  })

  // J1 at 1 rad (57.3°)
  const atOneRadian: Partial<RobotControlJoints> = {
    joints: [
      { value: 1, min: -2, max: 2, name: "Base" },
      { value: 0, min: -2, max: 2, name: "Shoulder" },
    ],
  }
  const angleUnits = () => screen.queryByRole("group", { name: "Angles in" })
  const chip = (name: "Degrees" | "Radians") =>
    screen.getByRole("button", { name })

  it("offers Angles in Degrees | Radians, with Degrees chosen", () => {
    setup(atOneRadian)
    fireEvent.click(jointTab())

    expect(angleUnits()).toBeVisible()
    expect(chip("Degrees")).toHaveAttribute("aria-pressed", "true")
    expect(chip("Radians")).toHaveAttribute("aria-pressed", "false")
    expect(joint("J1 Base")).toHaveAttribute("aria-valuetext", "57.3°")
  })

  it("shows the joints and their velocity in rad and rad/s once Radians is chosen, and tells the app", () => {
    const { onAngleUnitChange } = setup(atOneRadian)
    fireEvent.click(jointTab())

    fireEvent.click(chip("Radians"))

    expect(onAngleUnitChange).toHaveBeenLastCalledWith("rad")
    expect(chip("Radians")).toHaveAttribute("aria-pressed", "true")
    expect(joint("J1 Base")).toHaveAttribute("aria-valuetext", "1.000 rad")
    // 50 °/s
    expect(screen.getByRole("textbox", { name: "Velocity" })).toHaveValue(
      "0.87",
    )
    expect(screen.getByText("rad/s")).toBeVisible()
  })

  it("keeps Radians chosen when it is clicked again", () => {
    setup(atOneRadian)
    fireEvent.click(jointTab())

    fireEvent.click(chip("Radians"))
    fireEvent.click(chip("Radians"))

    expect(chip("Radians")).toHaveAttribute("aria-pressed", "true")
    expect(joint("J1 Base")).toHaveAttribute("aria-valuetext", "1.000 rad")
  })

  it("shows the app's angle unit and leaves the change to the app", () => {
    const { onAngleUnitChange } = setup(atOneRadian, { angleUnit: "rad" })
    fireEvent.click(jointTab())

    expect(joint("J1 Base")).toHaveAttribute("aria-valuetext", "1.000 rad")
    fireEvent.click(chip("Degrees"))

    expect(onAngleUnitChange).toHaveBeenLastCalledWith("deg")
    expect(joint("J1 Base")).toHaveAttribute("aria-valuetext", "1.000 rad")
  })

  it("offers no angle unit for linear axes", () => {
    setup({
      linear: true,
      joints: [{ value: 250, min: 0, max: 1000 }],
      velocity: { value: 100, min: 1, max: 250 },
    })
    fireEvent.click(jointTab())

    expect(angleUnits()).toBeNull()
  })

  it("keeps a held joint jog when the angle unit changes", () => {
    const { onJogStart, onJogStop } = setup()
    fireEvent.click(jointTab())

    drag(joint("J1 Base"), xOf(1))
    fireEvent.click(chip("Radians"))

    expect(onJogStart).toHaveBeenCalledTimes(1)
    expect(onJogStop).not.toHaveBeenCalled()
  })

  it("turns the angle unit off with the panel, not with jogging alone", () => {
    setup({}, { jogDisabled: true })
    fireEvent.click(jointTab())
    expect(chip("Radians")).toBeEnabled()
  })

  it("turns the angle unit off while the panel is disabled", () => {
    setup({}, { disabled: true })
    fireEvent.click(jointTab())
    expect(chip("Degrees")).toBeDisabled()
    expect(chip("Radians")).toBeDisabled()
  })

  it("jogs no joint while disabled", () => {
    const onJogStart = vi.fn()
    render(
      <I18nextProvider i18n={i18n}>
        <RobotControlPanel
          disabled
          velocity={{
            translate: { value: 125, min: 1, max: 250 },
            rotate: { value: 0.1, min: 0.01, max: 1 },
          }}
          onVelocityChange={vi.fn()}
          onJogStart={vi.fn()}
          onJogStop={vi.fn()}
          joints={{
            joints: [{ value: 0, min: -2, max: 2 }],
            velocity: { value: 0.5, min: 0.01, max: 1 },
            onVelocityChange: vi.fn(),
            onJogStart,
            onJogStop: vi.fn(),
          }}
        />
      </I18nextProvider>,
    )
    fireEvent.click(jointTab())

    press(joint("J1"), xOf(1))
    expect(onJogStart).not.toHaveBeenCalled()
  })
})

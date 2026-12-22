import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { RefObject } from "react"
import { I18nextProvider } from "react-i18next"
import { Quaternion } from "three"
import { afterEach, describe, expect, it, vi } from "vitest"
import { i18n } from "../../../i18n/config"
import { moveTo, pointerIsOver } from "../__fixtures__/pointer"
import type { JogHandle } from "../jogHandle"
import { JoggingGizmo } from "./JoggingGizmo"

// Whether the browser can draw 3D (the test setup gives jsdom a WebGL context)
const webgl = vi.hoisted(() => ({ available: true }))
vi.mock("../../utils/webglSupport", () => ({
  isWebGLAvailable: () => webgl.available,
}))

function setup({
  disabled = false,
  orientation = { current: new Quaternion() },
  motion,
  activeHandle,
  onWebGLUnavailable,
}: {
  disabled?: boolean
  orientation?: RefObject<Quaternion | null>
  motion?: "translate" | "rotate"
  activeHandle?: JogHandle
  onWebGLUnavailable?: () => void
} = {}) {
  const onJogStart = vi.fn()
  const onJogStop = vi.fn()
  const gizmo = (props: { motion?: "translate" | "rotate" }) => (
    <I18nextProvider i18n={i18n}>
      <JoggingGizmo
        orientation={orientation}
        onJogStart={onJogStart}
        onJogStop={onJogStop}
        disabled={disabled}
        activeHandle={activeHandle}
        onWebGLUnavailable={onWebGLUnavailable}
        {...props}
      />
    </I18nextProvider>
  )
  const view = render(gizmo({ motion }))
  const rerender = (props: { motion?: "translate" | "rotate" }) =>
    view.rerender(gizmo(props))
  return { onJogStart, onJogStop, rerender }
}

const setupResizeObserver = globalThis.ResizeObserver

afterEach(() => {
  vi.useRealTimers()
  webgl.available = true
  globalThis.ResizeObserver = setupResizeObserver
})

/**
 * Gives the box around the gizmo a size, as a browser reports it: jsdom lays
 * nothing out, and the test setup's ResizeObserver reports nothing. Call it
 * before the gizmo is rendered.
 */
function boxOfGizmo() {
  let report = (_width: number, _height: number) => {}
  globalThis.ResizeObserver = vi.fn((callback: ResizeObserverCallback) => ({
    observe(target: Element) {
      // Only the box around the gizmo, not the boxes in it (the canvas)
      if (!target.querySelector('[data-testid="jogging-gizmo"]')) return
      report = (width, height) =>
        callback(
          [{ target, contentRect: { width, height } } as ResizeObserverEntry],
          {} as ResizeObserver,
        )
    },
    unobserve() {},
    disconnect() {},
  })) as unknown as typeof ResizeObserver
  return {
    resize: (width: number, height: number) => act(() => report(width, height)),
  }
}

const handle = (name: string) =>
  screen.getByRole("button", { name: `Jog ${name}` })

/**
 * The two halves of the band along a rotate handle's arc, which take the
 * presses beside the button on its arrowhead: the elements before the button
 */
function bandOf(head: HTMLElement) {
  const second = head.previousElementSibling as HTMLElement
  const first = second.previousElementSibling as HTMLElement
  return [first, second]
}

describe("JoggingGizmo", () => {
  it("shows the axis letters only once they are placed, not in its corner before that", async () => {
    const orientation: RefObject<Quaternion | null> = { current: null }
    setup({ orientation })
    expect(screen.getByText("X")).not.toBeVisible()

    orientation.current = new Quaternion()
    await waitFor(() => expect(screen.getByText("X")).toBeVisible())
  })

  it("says it cannot be drawn, with no handles nobody sees, and tells the app, when the browser has no WebGL", () => {
    webgl.available = false
    const onWebGLUnavailable = vi.fn()
    setup({ onWebGLUnavailable })

    expect(
      screen.getByText(
        "Gizmo controls need WebGL, which this browser does not provide.",
      ),
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: /^Jog / })).toBeNull()
    expect(onWebGLUnavailable).toHaveBeenCalledExactlyOnceWith("preflight")
  })

  it("is a square as big as fits in the box around it, and follows the box's size", () => {
    const box = boxOfGizmo()
    setup()
    const gizmo = screen.getByTestId("jogging-gizmo")

    box.resize(200, 300)
    expect(gizmo).toHaveStyle({ width: "200px", height: "200px" })
    box.resize(500, 150)
    expect(gizmo).toHaveStyle({ width: "150px", height: "150px" })
  })

  it.each([
    ["translate", ["X+", "X-", "Y+", "Y-", "Z+", "Z-"]],
    ["rotate", ["Rx+", "Rx-", "Ry+", "Ry-", "Rz+", "Rz-"]],
  ] as const)("to %s, has a handle for each direction of each axis, named like the jog buttons and reached by the keyboard", (motion, names) => {
    setup({ motion })

    expect(screen.getAllByRole("button", { name: /^Jog / })).toHaveLength(6)
    for (const name of names) expect(handle(name)).toBeVisible()
    handle(names[0]).focus()
    expect(handle(names[0])).toHaveFocus()
  })

  it.each([
    ["translate", "Y-", "y"],
    ["rotate", "Rz-", "z"],
  ] as const)("to %s, jogs by the held handle until it is let go", (motion, name, axis) => {
    const { onJogStart, onJogStop } = setup({ motion })

    fireEvent.pointerDown(handle(name), { button: 0, pointerId: 1 })
    expect(onJogStart).toHaveBeenCalledWith(axis, "-")
    expect(handle(name)).toHaveAttribute("aria-pressed", "true")

    fireEvent.pointerUp(handle(name))
    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(handle(name)).toHaveAttribute("aria-pressed", "false")
  })

  it("stops when the pointer leaves the held handle, as on a release", () => {
    const { onJogStop } = setup()

    fireEvent.pointerDown(handle("Y-"), { button: 0, pointerId: 1 })
    pointerIsOver(handle("Y-"))
    moveTo(handle("Y-"))
    expect(onJogStop).not.toHaveBeenCalled()

    pointerIsOver(handle("X+"))
    moveTo(handle("Y-"))
    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(handle("Y-")).toHaveAttribute("aria-pressed", "false")
  })

  it("in rotate mode, a handle is its whole band and its arrowhead: the pointer may move along them, and leaves it only past them", () => {
    const { onJogStop } = setup({ motion: "rotate" })
    const [half, otherHalf] = bandOf(handle("Rz-"))

    fireEvent.pointerDown(half, { button: 0, pointerId: 1 })
    expect(handle("Rz-")).toHaveAttribute("aria-pressed", "true")
    for (const part of [half, otherHalf, handle("Rz-")]) {
      pointerIsOver(part)
      moveTo(half)
    }
    expect(onJogStop).not.toHaveBeenCalled()

    // The band of another handle, which crosses this one's
    pointerIsOver(bandOf(handle("Rx+"))[0])
    moveTo(half)
    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(handle("Rz-")).toHaveAttribute("aria-pressed", "false")
  })

  it("shows a handle as hovered only until the pointer leaves it", () => {
    setup()
    const background = () => getComputedStyle(handle("X+")).backgroundColor
    const plain = background()

    fireEvent.pointerEnter(handle("X+"))
    expect(background()).not.toBe(plain)
    fireEvent.pointerLeave(handle("X+"))
    expect(background()).toBe(plain)
  })

  it("shows no hover while disabled, though a band still gets the pointer", () => {
    setup({ motion: "rotate", disabled: true })
    const [half] = bandOf(handle("Rz-"))
    const highlight = half.previousElementSibling as HTMLElement
    const plain = getComputedStyle(highlight).backgroundColor

    fireEvent.pointerEnter(half)
    expect(getComputedStyle(highlight).backgroundColor).toBe(plain)
  })

  it("stops a running jog when the motion changes, so a translation never goes on as a rotation", () => {
    const { onJogStop, rerender } = setup({ motion: "translate" })

    fireEvent.pointerDown(handle("X+"), { button: 0, pointerId: 1 })
    rerender({ motion: "rotate" })

    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(handle("Rx+")).toHaveAttribute("aria-pressed", "false")
  })

  it("shows the running step's handle as pressed, also while disabled for the step", () => {
    setup({ activeHandle: { axis: "x", direction: "+" }, disabled: true })

    expect(handle("X+")).toHaveAttribute("aria-pressed", "true")
    expect(handle("X-")).toHaveAttribute("aria-pressed", "false")
  })

  it.each([
    ["while disabled", { disabled: true }],
    ["until it has an orientation", { orientation: { current: null } }],
  ])("does not jog %s, not even from a band", (_, options) => {
    const { onJogStart } = setup({ motion: "rotate", ...options })

    expect(handle("Rx+")).toBeDisabled()
    fireEvent.pointerDown(bandOf(handle("Rx+"))[0], {
      button: 0,
      pointerId: 1,
    })
    expect(onJogStart).not.toHaveBeenCalled()
  })

  it("comes on once it has an orientation, so its arrows never point the wrong way", async () => {
    const orientation: RefObject<Quaternion | null> = { current: null }
    setup({ orientation })
    expect(handle("X+")).toBeDisabled()

    // What JoggingGizmoOrientation does from the app's 3D scene
    orientation.current = new Quaternion()
    await waitFor(() => expect(handle("X+")).toBeEnabled())
  })

  it("says what is missing when no orientation arrives", () => {
    vi.useFakeTimers()
    const warn = vi.mocked(console.warn)
    warn.mockClear()

    setup({ orientation: { current: null } })
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("JoggingGizmoOrientation"),
    )
  })
})

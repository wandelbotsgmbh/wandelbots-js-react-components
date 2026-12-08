import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import { moveTo, pointerIsOver } from "./__fixtures__/pointer"
import { useHold } from "./useHold"

type Target = "a" | "b"

function Controls(props: {
  onStart: (target: Target) => void
  onStop: () => void
  disabled?: boolean
}) {
  const { handlersFor, held } = useHold<Target>({
    ...props,
    isSame: (a, b) => a === b,
  })
  return (
    <div>
      <button type="button" {...handlersFor("a")}>
        <span data-testid="inside-a">a</span>
      </button>
      <button type="button" {...handlersFor("b")}>
        b
      </button>
      <output>{held ?? "none"}</output>
    </div>
  )
}

const button = (name: Target) => screen.getByRole("button", { name })

function setup(disabled = false) {
  const onStart = vi.fn()
  const onStop = vi.fn()
  const view = render(
    <Controls onStart={onStart} onStop={onStop} disabled={disabled} />,
  )
  const press = (name: Target) =>
    fireEvent.pointerDown(button(name), { button: 0, pointerId: 1 })
  return { onStart, onStop, press, view }
}

/** Gives jsdom the pointer capture of a browser, for one test */
function withPointerCapture() {
  const proto = HTMLElement.prototype
  const original = {
    setPointerCapture: proto.setPointerCapture,
    hasPointerCapture: proto.hasPointerCapture,
    releasePointerCapture: proto.releasePointerCapture,
  }
  const captured = new Set<number>()
  const mocks = {
    setPointerCapture: vi.fn((id: number) => void captured.add(id)),
    hasPointerCapture: (id: number) => captured.has(id),
    releasePointerCapture: vi.fn((id: number) => void captured.delete(id)),
  }
  Object.assign(proto, mocks)
  onTestFinished(() => {
    Object.assign(proto, original)
  })
  return mocks
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  })
  document.dispatchEvent(new Event("visibilitychange"))
}

describe("useHold", () => {
  it("runs while a control is held and stops once on release", () => {
    const { onStart, onStop, press } = setup()

    press("a")
    expect(onStart).toHaveBeenCalledWith("a")
    expect(screen.getByRole("status")).toHaveTextContent("a")

    fireEvent.pointerUp(button("a"))
    fireEvent.pointerUp(button("a"))
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("status")).toHaveTextContent("none")
  })

  it("ignores a second control while one is held", () => {
    const { onStart, onStop, press } = setup()

    press("a")
    press("b")
    fireEvent.pointerUp(button("b"))

    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onStop).not.toHaveBeenCalled()
  })

  it.each([
    ["another mouse button than the main one", { button: 2 }],
    ["Ctrl+click", { button: 0, ctrlKey: true }],
  ])("does not start on %s", (_, init) => {
    const { onStart } = setup()

    fireEvent.pointerDown(button("a"), { pointerId: 1, ...init })

    expect(onStart).not.toHaveBeenCalled()
  })

  it.each([
    ["the pointer is cancelled", "pointerCancel"],
    ["the pointer capture is lost", "lostPointerCapture"],
    ["the control loses focus", "blur"],
    ["a pointer it could not capture leaves the control", "pointerLeave"],
  ] as const)("stops when %s, without waiting for a release", (_, event) => {
    const { onStop, press } = setup()

    press("a")
    fireEvent[event](button("a"))
    expect(onStop).toHaveBeenCalledTimes(1)

    // A release that still comes stops nothing more
    fireEvent.pointerUp(button("a"))
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it("captures the pointer, so its moves and release reach the control anywhere, and gives it back when the hold ends first", () => {
    const capture = withPointerCapture()
    const { press } = setup()

    press("a")
    expect(capture.setPointerCapture).toHaveBeenCalledWith(1)
    expect(capture.releasePointerCapture).not.toHaveBeenCalled()
    pointerIsOver(null)
    moveTo(button("a"))

    // So the control it left shows no hover
    expect(capture.releasePointerCapture).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("stops when the pointer moves off the control, as on a release, and stops once", () => {
    const { onStop, press } = setup()

    press("a")
    pointerIsOver(button("b"))
    moveTo(button("a"))
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("status")).toHaveTextContent("none")

    // More moves out there, and the release that still comes, stop nothing more
    moveTo(button("a"))
    fireEvent.pointerUp(button("a"), { pointerId: 1 })
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it("stops when the pointer leaves the page, and does not start again when it comes back without a new press", () => {
    const { onStart, onStop, press } = setup()

    press("a")
    // Nothing lies under it
    pointerIsOver(null)
    moveTo(button("a"), { clientX: -40, clientY: 12 })
    expect(onStop).toHaveBeenCalledTimes(1)

    pointerIsOver(button("a"))
    moveTo(button("a"))
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("status")).toHaveTextContent("none")
  })

  it("goes on while the pointer moves on the control, also over what is inside it", () => {
    const { onStop, press } = setup()

    press("a")
    const under = pointerIsOver(button("a"))
    moveTo(button("a"), { clientX: 31, clientY: 12 })
    pointerIsOver(screen.getByTestId("inside-a"))
    moveTo(button("a"))

    expect(onStop).not.toHaveBeenCalled()
    // Asked of the page where the pointer is
    expect(under).toHaveBeenCalledWith(31, 12)
  })

  it("keeps the hold when another pointer moves off the control", () => {
    const { onStop, press } = setup()

    press("a")
    pointerIsOver(button("b"))
    moveTo(button("a"), { pointerId: 2, buttons: 0 })
    moveTo(button("a"), { pointerId: 2 })

    expect(onStop).not.toHaveBeenCalled()
  })

  it("stops when the pointer leaves even when the app's onStart throws", () => {
    const swallow = (event: ErrorEvent) => event.preventDefault()
    window.addEventListener("error", swallow)
    const onStop = vi.fn()
    render(
      <Controls
        onStart={() => {
          throw new Error("the app failed after sending the jog")
        }}
        onStop={onStop}
      />,
    )

    try {
      fireEvent.pointerDown(button("a"), { button: 0, pointerId: 1 })
    } catch {
      // the app's error, passed on
    }
    pointerIsOver(null)
    moveTo(button("a"))

    expect(onStop).toHaveBeenCalledTimes(1)
    window.removeEventListener("error", swallow)
  })

  it("asks the control's own root what lies under the pointer, as the page only sees the host of a shadow tree", () => {
    const host = document.createElement("div")
    document.body.append(host)
    const shadow = host.attachShadow({ mode: "open" })
    const container = shadow.appendChild(document.createElement("div"))
    const onStop = vi.fn()
    render(<Controls onStart={vi.fn()} onStop={onStop} />, { container })
    const a = within(container).getByRole("button", { name: "a" })
    pointerIsOver(host)

    fireEvent.pointerDown(a, { button: 0, pointerId: 1 })
    pointerIsOver(a, shadow)
    moveTo(a)
    expect(onStop).not.toHaveBeenCalled()

    pointerIsOver(within(container).getByRole("button", { name: "b" }), shadow)
    moveTo(a)
    expect(onStop).toHaveBeenCalledTimes(1)
    host.remove()
  })

  it("stops once in all when a release is followed by an unmount", () => {
    const { onStop, press, view } = setup()

    press("a")
    fireEvent.pointerUp(button("a"))
    view.unmount()

    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["Space", { key: " " }],
    ["Enter", { key: "Enter" }],
    ["Cmd+Enter", { key: "Enter", metaKey: true }],
    ["an auto-repeated Space", { key: " ", repeat: true }],
  ])("does not start with %s, and leaves the key to the browser", (_, key) => {
    const { onStart, onStop } = setup()

    const down = fireEvent.keyDown(button("a"), key)
    const up = fireEvent.keyUp(button("a"), key)

    expect(onStart).not.toHaveBeenCalled()
    expect(onStop).not.toHaveBeenCalled()
    expect(screen.getByRole("status")).toHaveTextContent("none")
    // Not prevented
    expect(down).toBe(true)
    expect(up).toBe(true)
  })

  it.each([
    ["Cmd", { key: "Meta", metaKey: true }],
    ["Enter", { key: "Enter" }],
    ["Space", { key: " " }],
  ])("stops a pointer hold once when a key is pressed, e.g. %s, and starts none with it", (_, key) => {
    const { onStart, onStop, press } = setup()

    press("a")
    fireEvent.keyDown(button("a"), key)
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("status")).toHaveTextContent("none")

    fireEvent.keyDown(button("a"), { ...key, repeat: true })
    fireEvent.keyUp(button("a"), key)
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it("stops when a key is pressed away from the control, also in a part of the app that keeps its keys to itself", () => {
    const onStop = vi.fn()
    render(
      <>
        <Controls onStart={vi.fn()} onStop={onStop} />
        {/* biome-ignore lint/a11y/noStaticElementInteractions: an app's own part */}
        <div onKeyDown={(event) => event.stopPropagation()}>
          <input aria-label="app field" />
        </div>
      </>,
    )
    const field = screen.getByRole("textbox", { name: "app field" })

    fireEvent.pointerDown(button("a"), { button: 0, pointerId: 1 })
    fireEvent.keyDown(field, { key: "x" })
    expect(onStop).toHaveBeenCalledTimes(1)

    // No hold: a key is nothing to the controls
    fireEvent.keyDown(field, { key: "x" })
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it("goes on through the auto-repeat of a key that was down before the press", () => {
    const { onStop, press } = setup()

    press("a")
    fireEvent.keyDown(button("a"), { key: "a", repeat: true })

    expect(onStop).not.toHaveBeenCalled()
  })

  it("stops a pointer hold when a move shows the primary button is up: its release never arrived, or came while another button stays pressed", () => {
    const { onStop, press } = setup()

    press("a")
    fireEvent.pointerMove(button("a"), { pointerId: 1, buttons: 3 })
    expect(onStop).not.toHaveBeenCalled()
    fireEvent.pointerMove(button("a"), { pointerId: 1, buttons: 2 })

    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it("keeps the context menu off the controls", () => {
    setup()

    expect(fireEvent.contextMenu(button("a"))).toBe(false)
  })

  it("does not start while disabled", () => {
    const { onStart, press } = setup(true)

    press("a")

    expect(onStart).not.toHaveBeenCalled()
  })

  it.each([
    [
      "it becomes disabled",
      ({ onStart, onStop, view }: ReturnType<typeof setup>) =>
        view.rerender(<Controls onStart={onStart} onStop={onStop} disabled />),
    ],
    ["it unmounts", ({ view }: ReturnType<typeof setup>) => view.unmount()],
    [
      "the window loses focus, e.g. switching to another app",
      () => window.dispatchEvent(new Event("blur")),
    ],
    [
      "the tab is hidden",
      () => {
        setVisibility("hidden")
        setVisibility("visible")
      },
    ],
  ])("stops when %s", (_, end) => {
    const held = setup()

    held.press("a")
    act(() => end(held))

    expect(held.onStop).toHaveBeenCalledTimes(1)
  })
})

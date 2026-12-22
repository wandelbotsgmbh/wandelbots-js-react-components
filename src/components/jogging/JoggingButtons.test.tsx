import { fireEvent, render, screen } from "@testing-library/react"
import { I18nextProvider } from "react-i18next"
import { afterEach, describe, expect, it, vi } from "vitest"
import { i18n } from "../../i18n/config"
import type { JogHandle } from "./jogHandle"
import { JoggingButtons } from "./JoggingButtons"

type Props = {
  motion?: "translate" | "rotate"
  activeHandle?: JogHandle | null
  disabled?: boolean
}

function setup(props: Props = {}) {
  const onJogStart = vi.fn()
  const onJogStop = vi.fn()
  const buttons = (p: Props) => (
    <I18nextProvider i18n={i18n}>
      <JoggingButtons onJogStart={onJogStart} onJogStop={onJogStop} {...p} />
    </I18nextProvider>
  )
  const view = render(buttons(props))
  const rerender = (p: Props) => view.rerender(buttons(p))
  return { onJogStart, onJogStop, rerender }
}

const button = (name: string) =>
  screen.getByRole("button", { name: `Jog ${name}` })

/**
 * Where a button's turn icon is, and whether it is mirrored: null without one.
 * The icon turns clockwise, mirrored counterclockwise.
 */
function turnIconOf(element: HTMLElement) {
  const icons = element.querySelectorAll("svg")
  if (icons.length === 0) return null
  const label = [...element.childNodes].find(
    (node) => node.nodeType === Node.TEXT_NODE,
  )
  const beforeLabel =
    !!label &&
    !!(
      icons[0].compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING
    )
  return {
    count: icons.length,
    side: beforeLabel ? "before the label" : "after the label",
    mirrored: icons[0].style.transform.includes("scaleX(-1)"),
  }
}

afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint")
})

/**
 * Says which element lies under the pointer, as the page does in a browser:
 * jsdom lays nothing out, and has no elementFromPoint
 */
function pointerIsOver(element: Element | null) {
  document.elementFromPoint = () => element
}

describe("JoggingButtons", () => {
  it("has a button for each direction of each axis, named like the gizmo's handles", () => {
    setup()

    for (const name of ["X-", "X+", "Y-", "Y+", "Z-", "Z+"]) {
      expect(button(name)).toBeVisible()
      expect(button(name)).toHaveTextContent(name)
    }
  })

  it("jogs along the held button's axis and direction until it is let go", () => {
    const { onJogStart, onJogStop } = setup()

    fireEvent.pointerDown(button("Y-"), { button: 0, pointerId: 1 })
    expect(onJogStart).toHaveBeenCalledWith("y", "-")
    expect(button("Y-")).toHaveAttribute("aria-pressed", "true")

    fireEvent.pointerUp(button("Y-"))
    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(button("Y-")).toHaveAttribute("aria-pressed", "false")
  })

  it("stops when the pointer leaves the held button, as on a release, and does not jog with the button it gets to", () => {
    const { onJogStart, onJogStop } = setup()

    fireEvent.pointerDown(button("Y-"), { button: 0, pointerId: 1 })
    pointerIsOver(button("Y+"))
    fireEvent.pointerMove(button("Y-"), { pointerId: 1, buttons: 1 })

    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(button("Y-")).toHaveAttribute("aria-pressed", "false")
    expect(onJogStart).toHaveBeenCalledTimes(1)

    // The release that still comes stops nothing more
    fireEvent.pointerUp(button("Y-"), { pointerId: 1 })
    expect(onJogStop).toHaveBeenCalledTimes(1)
  })

  it("does not jog from the keyboard: Space or Enter on a focused button start nothing", () => {
    const { onJogStart } = setup()

    // Still reached by the keyboard, and named
    button("Z+").focus()
    expect(button("Z+")).toHaveFocus()
    fireEvent.keyDown(button("Z+"), { key: " " })
    fireEvent.keyUp(button("Z+"), { key: " " })
    fireEvent.keyDown(button("Z+"), { key: "Enter" })

    expect(onJogStart).not.toHaveBeenCalled()
    expect(button("Z+")).toHaveAttribute("aria-pressed", "false")
  })

  it("in rotate mode, turns about the held button's axis, named like the rotate handles", () => {
    const { onJogStart } = setup({ motion: "rotate" })

    for (const name of ["Rx-", "Rx+", "Ry-", "Ry+", "Rz-", "Rz+"]) {
      expect(button(name)).toHaveTextContent(name.toUpperCase())
    }
    expect(screen.queryByRole("button", { name: "Jog X+" })).toBeNull()

    fireEvent.pointerDown(button("Rx+"), { button: 0, pointerId: 1 })
    expect(onJogStart).toHaveBeenCalledWith("x", "+")
  })

  it("shows which way a rotate button turns, seen with the axis pointing at the viewer: clockwise for minus, counterclockwise for plus", () => {
    setup({ motion: "rotate" })

    for (const axis of ["x", "y", "z"]) {
      expect(turnIconOf(button(`R${axis}-`))).toMatchObject({
        count: 1,
        side: "before the label",
        mirrored: false,
      })
      expect(turnIconOf(button(`R${axis}+`))).toMatchObject({
        count: 1,
        side: "before the label",
        mirrored: true,
      })
    }
  })

  it("has no turn icons when it translates", () => {
    setup({ motion: "translate" })

    for (const name of ["X-", "X+", "Z-", "Z+"]) {
      expect(turnIconOf(button(name))).toBeNull()
    }
  })

  it("stops a running jog when the motion changes, so a translation never goes on as a rotation", () => {
    const { onJogStop, rerender } = setup({ motion: "translate" })

    fireEvent.pointerDown(button("X+"), { button: 0, pointerId: 1 })
    rerender({ motion: "rotate" })

    expect(onJogStop).toHaveBeenCalledTimes(1)
    expect(button("Rx+")).toHaveAttribute("aria-pressed", "false")
  })

  it("shows the active handle as pressed while no button is held, also while disabled for a running step", () => {
    setup({ activeHandle: { axis: "x", direction: "+" }, disabled: true })

    expect(button("X+")).toHaveAttribute("aria-pressed", "true")
    expect(button("X-")).toHaveAttribute("aria-pressed", "false")
  })

  it("stops when the primary button is released while another stays pressed", () => {
    const { onJogStop } = setup()

    fireEvent.pointerDown(button("X+"), { button: 0, buttons: 1, pointerId: 1 })
    fireEvent.pointerMove(button("X+"), { pointerId: 1, buttons: 3 })
    fireEvent.pointerMove(button("X+"), { pointerId: 1, buttons: 2 })

    expect(onJogStop).toHaveBeenCalledTimes(1)
  })

  it("does not jog while disabled", () => {
    const { onJogStart } = setup({ disabled: true })

    expect(button("X+")).toBeDisabled()
    fireEvent.pointerDown(button("X+"), { button: 0, pointerId: 1 })
    expect(onJogStart).not.toHaveBeenCalled()
  })
})

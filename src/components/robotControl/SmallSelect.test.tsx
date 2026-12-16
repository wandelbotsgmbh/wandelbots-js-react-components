import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, type MockInstance, vi } from "vitest"
import { SmallSelect } from "./SmallSelect"

let placed: MockInstance | undefined

/** Puts every element at `top`, 34 px high: where the select is */
function placeSelectAt(top: number) {
  placed = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
  placed.mockReturnValue({
    top,
    bottom: top + 34,
    height: 34,
    left: 100,
    right: 272,
    width: 172,
    x: 100,
    y: top,
    toJSON: () => ({}),
  })
}

function openMenu() {
  render(
    <>
      <span id="label">TCP</span>
      <SmallSelect
        labelId="label"
        width="172px"
        options={[
          { id: "flange", label: "Flange" },
          { id: "gripper", label: "Gripper" },
        ]}
        value="flange"
        onChange={vi.fn()}
      />
    </>,
  )
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "TCP" }))
  // The menu's paper: MUI places it with top and left
  return screen.getByRole("listbox").closest(".MuiPaper-root") as HTMLElement
}

describe("SmallSelect", () => {
  // Only this spy: restoring all mocks would undo the setup's ResizeObserver
  afterEach(() => placed?.mockRestore())

  // jsdom's window is 768 px high
  it("opens its menu below the select in the upper half of the window", () => {
    placeSelectAt(40)

    expect(openMenu().style.top).toBe("74px")
  })

  it("opens its menu above the select in the lower half, not over it", () => {
    // A bar along the window's bottom: below it is no room for the menu,
    // and the menu pushed up to fit would lie over the select
    placeSelectAt(720)

    expect(openMenu().style.top).toBe("720px")
  })
})

import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { I18nextProvider } from "react-i18next"
import { Quaternion } from "three"
import { describe, expect, it, vi } from "vitest"
import { i18n } from "../../../i18n/config"
import type { JogHandle } from "../jogHandle"
import { JoggingGizmo } from "./JoggingGizmo"

// jsdom draws no 3D: here the canvas shows its scene as plain children, and
// the scene only keeps the handle the gizmo asks it to light
const scene = vi.hoisted(() => ({
  lit: undefined as JogHandle | null | undefined,
}))
vi.mock("@react-three/fiber", async (original) => ({
  ...(await original<typeof import("@react-three/fiber")>()),
  Canvas: ({ children }: { children: ReactNode }) => children,
}))
vi.mock("./GizmoScene", () => ({
  GizmoScene: ({ lit }: { lit: JogHandle | null }) => {
    scene.lit = lit
    return null
  },
}))

const orientation = { current: new Quaternion() }

function gizmo(motion: "translate" | "rotate", disabled: boolean) {
  return (
    <I18nextProvider i18n={i18n}>
      <JoggingGizmo
        orientation={orientation}
        motion={motion}
        onJogStart={() => {}}
        onJogStop={() => {}}
        disabled={disabled}
      />
    </I18nextProvider>
  )
}

const handle = (name: string) =>
  screen.getByRole("button", { name: `Jog ${name}` })

describe("JoggingGizmo's 3D scene", () => {
  it("lights the handle under the pointer", () => {
    render(gizmo("translate", false))

    fireEvent.pointerEnter(handle("X+"))

    expect(scene.lit).toEqual({ axis: "x", direction: "+" })
  })

  it("lights no handle while disabled, though a rotate band still gets the pointer", () => {
    render(gizmo("rotate", true))
    // The band half just before the button on the arrowhead
    const band = handle("Rz-").previousElementSibling as HTMLElement

    fireEvent.pointerEnter(band)

    expect(scene.lit).toBeNull()
  })

  it("puts out the hovered handle when the gizmo becomes disabled", () => {
    const view = render(gizmo("translate", false))
    fireEvent.pointerEnter(handle("X+"))

    view.rerender(gizmo("translate", true))

    expect(scene.lit).toBeNull()
  })
})

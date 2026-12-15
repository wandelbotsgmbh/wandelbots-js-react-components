import { renderHook } from "@testing-library/react"
import { Quaternion } from "three"
import { describe, expect, it } from "vitest"
import { about, expectTip } from "./__fixtures__/helpers"
import { useJogFrameInView } from "./useJogFrameInView"

describe("useJogFrameInView", () => {
  /**
   * A gizmo that jogs in the tool's frame, seen by a camera that looks along
   * NOVA's -Z (no turn): the tool turns as the test says
   */
  function toolFrameGizmo() {
    const camera = { current: new Quaternion() }
    const tool = { current: new Quaternion() }
    const { result, rerender } = renderHook(
      ({ holding }) => useJogFrameInView(camera, () => tool.current, holding),
      { initialProps: { holding: false } },
    )
    const seen = () => {
      const q = result.current.current
      if (!q) throw new Error("no orientation")
      return q
    }
    const hold = (holding: boolean) => rerender({ holding })
    return { camera, tool, seen, hold }
  }

  it("follows a frame that turns, such as the tool's", () => {
    const { tool, seen } = toolFrameGizmo()
    expectTip(seen(), "x+", 1, 0)

    tool.current = about([0, 0, 1], 90)

    // X+ now points up on screen (y down)
    expectTip(seen(), "x+", 0, -1)
  })

  it("keeps the frame of the press while a handle is held, so the tool turning about the held axis does not turn the handle away under a still pointer", () => {
    const { tool, seen, hold } = toolFrameGizmo()

    hold(true)
    expectTip(seen(), "x+", 1, 0)
    // Jogged about its Z, the tool turns
    tool.current = about([0, 0, 1], 90)
    expectTip(seen(), "x+", 1, 0)

    // Let go, the gizmo shows the tool as it is now
    hold(false)
    expectTip(seen(), "x+", 0, -1)
  })

  it("still follows the camera while a handle is held", () => {
    const { camera, seen, hold } = toolFrameGizmo()

    hold(true)
    expectTip(seen(), "x+", 1, 0)
    // The app rolls its camera a quarter turn: the axes roll the other way
    camera.current = about([0, 0, 1], -90)

    expectTip(seen(), "x+", 0, 1)
  })

  it("is empty until the camera's orientation arrives", () => {
    const { result } = renderHook(() =>
      useJogFrameInView({ current: null }, undefined, false),
    )

    expect(result.current.current).toBeNull()
  })
})

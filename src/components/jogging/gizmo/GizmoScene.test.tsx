import { act, render } from "@testing-library/react"
import { Quaternion, Vector3 } from "three"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GizmoScene, type GizmoShape } from "./GizmoScene"

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
  })
})
afterEach(() => {
  vi.useRealTimers()
})

const nextFrame = () => act(() => vi.advanceTimersToNextFrame())

const turned = (angle: number) =>
  new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle)

const dots = (count: number): GizmoShape[] =>
  Array.from({ length: count }, () => ({ d: "M0 0Z", color: "#fff" }))

function setup({ placesAll = true } = {}) {
  const orientation = { current: null as Quaternion | null }
  const shapes = vi.fn(() => dots(3))
  const place = vi.fn(() => placesAll)
  const view = render(
    <GizmoScene
      orientation={orientation}
      lit={null}
      disabled={false}
      size={200}
      radius={80}
      overlay={{ current: new Map() }}
      place={place}
      shapes={shapes}
    />,
  )
  const paths = () => view.container.querySelectorAll("svg > path")
  return { orientation, shapes, place, paths }
}

describe("GizmoScene", () => {
  it("draws before its first orientation, but places no handles by it", () => {
    const { shapes, place, paths } = setup()
    nextFrame()

    expect(paths()).toHaveLength(3)
    expect(shapes).toHaveBeenCalledTimes(1)
    expect(place).not.toHaveBeenCalled()
  })

  it("draws again when the orientation turns, and not while it keeps still", () => {
    const { orientation, shapes } = setup()
    orientation.current = turned(0)
    nextFrame()
    shapes.mockClear()

    nextFrame()
    expect(shapes).not.toHaveBeenCalled()

    orientation.current = turned(1)
    nextFrame()
    expect(shapes).toHaveBeenCalledTimes(1)
  })

  it("draws again until every handle is placed", () => {
    const { orientation, place } = setup({ placesAll: false })
    orientation.current = turned(0)
    nextFrame()
    nextFrame()

    expect(place).toHaveBeenCalledTimes(2)
  })

  it("keeps only the paths of what it draws now", () => {
    const { orientation, shapes, paths } = setup()
    orientation.current = turned(0)
    nextFrame()

    shapes.mockReturnValue(dots(1))
    orientation.current = turned(1)
    nextFrame()

    expect(paths()).toHaveLength(1)
  })
})

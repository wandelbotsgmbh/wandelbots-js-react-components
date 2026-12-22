import { type RefObject, useLayoutEffect } from "react"
import type { Quaternion } from "three"
import { hasTurned } from "./gizmoView"

/**
 * Has `draw` draw the gizmo whenever `orientation` turns, and after each
 * render (a new size, another handle lit). `draw` returns whether it is done
 * with that orientation: it is asked again until it is, e.g. while not every
 * handle is there to place.
 *
 * Looking for a turn every animation frame costs a comparison of two
 * rotations; drawing happens only after a turn or a render.
 */
export function useGizmoTurn(
  orientation: RefObject<Quaternion | null>,
  draw: (orientation: Quaternion | null) => boolean,
) {
  // No dependencies: whatever changed in a render can change the drawing
  useLayoutEffect(() => {
    let last: Quaternion | null = null
    let drawn = false
    let frame = 0
    const look = () => {
      const q = orientation.current
      // Before the first orientation, one drawing is enough
      if (q ? hasTurned(last, q) : !drawn) {
        if (draw(q) && q) last = q.clone()
        drawn = true
      }
      frame = requestAnimationFrame(look)
    }
    look()
    return () => cancelAnimationFrame(frame)
  })
}

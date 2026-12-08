import { type RefObject, useMemo, useRef } from "react"
import { Quaternion } from "three"
import { jogFrameInView } from "./gizmoView"

const WORLD = new Quaternion()

/**
 * The jog frame as the camera sees it: `orientation` turned to the frame,
 * worked out anew each time it is read, so a frame that turns is followed.
 *
 * While `holding`, the frame stays as it was when the hold started, and only
 * the camera is followed. Jogged about one of its axes, the tool's frame
 * turns: the held handle would turn away under a pointer that keeps still,
 * and the hold would end by itself. Kept still, the gizmo shows the axis the
 * robot jogs along or about, which a jog of one axis does not move. On
 * release it turns to the frame as it is then.
 */
export function useJogFrameInView(
  orientation: RefObject<Quaternion | null>,
  frameQuaternion: Quaternion | (() => Quaternion) = WORLD,
  holding = false,
): RefObject<Quaternion | null> {
  const frame = useRef(frameQuaternion)
  frame.current = frameQuaternion
  const hold = useRef(holding)
  hold.current = holding
  return useMemo(() => {
    const seen = new Quaternion()
    // The frame as it was when the hold started, read at its first look
    const held = new Quaternion()
    let isHeld = false
    return {
      get current() {
        const view = orientation.current
        if (!view) return null
        if (!hold.current) isHeld = false
        if (!isHeld) {
          const f = frame.current
          held.copy(typeof f === "function" ? f() : f)
          isHeld = hold.current
        }
        return jogFrameInView(view, held, seen)
      },
    }
  }, [orientation])
}

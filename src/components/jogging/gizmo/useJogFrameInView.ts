import { type RefObject, useMemo, useRef } from "react"
import { Quaternion } from "three"

const WORLD = new Quaternion()

/**
 * The jog frame as the camera sees it: `orientation` (NOVA's axes as the
 * camera sees them) turned by the frame, worked out anew each time it is
 * read, so a frame that turns is followed.
 *
 * While `holding`, the frame stays as it was when the hold started and only
 * the camera is followed: jogged about one of its axes, the tool's frame
 * turns, and the held handle would turn away under a pointer that keeps
 * still, which ends the hold.
 */
export function useJogFrameInView(
  orientation: RefObject<Quaternion | null>,
  frameQuaternion: Quaternion | (() => Quaternion) = WORLD,
  holding = false,
): RefObject<Quaternion | null> {
  const latest = useRef({ frameQuaternion, holding })
  latest.current = { frameQuaternion, holding }
  return useMemo(() => {
    const seen = new Quaternion()
    // The frame as it was when the hold started, read at its first look
    const held = new Quaternion()
    let isHeld = false
    return {
      get current() {
        const view = orientation.current
        if (!view) return null
        const { frameQuaternion: frame, holding } = latest.current
        if (!holding) isHeld = false
        if (!isHeld) {
          held.copy(typeof frame === "function" ? frame() : frame)
          isHeld = holding
        }
        return seen.copy(view).multiply(held)
      },
    }
  }, [orientation])
}

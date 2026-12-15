import {
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from "react"
import {
  capturePointer,
  isPointerOn,
  preventContextMenu,
  primaryReleased,
  releasePointer,
  startsPointerHold,
  useEndHoldWhenUnattended,
} from "./holdSafety"

export type HoldOptions<T> = {
  /** A control was pressed: act on `target` until `onStop` */
  onStart: (target: T) => void
  onStop: () => void
  disabled?: boolean
  /** Whether two targets are the same control */
  isSame: (a: T, b: T) => boolean
}

/**
 * Press-and-hold for controls that move the robot: `onStart` when a control
 * is pressed with a pointer, `onStop` once when the hold ends, by the rules
 * of holdSafety. One hold at a time: a control pressed during a hold does
 * nothing.
 */
export function useHold<T>({
  onStart,
  onStop,
  disabled = false,
  isSame,
}: HoldOptions<T>) {
  // The held target, the pointer that holds it, the element with its capture
  const hold = useRef<{ target: T; pointerId: number; element: Element }>(null)
  const [held, setHeld] = useState<T | null>(null)
  const latest = useRef({ onStop, isSame })
  latest.current = { onStop, isSame }

  const stop = useCallback((target?: T) => {
    const current = hold.current
    if (!current) return
    if (target !== undefined && !latest.current.isSame(current.target, target))
      return
    hold.current = null
    setHeld(null)
    releasePointer(current.element, current.pointerId)
    latest.current.onStop()
  }, [])

  const stopAny = useCallback(() => stop(), [stop])
  useEndHoldWhenUnattended(held !== null, disabled, stopAny)

  /**
   * The handlers of an element that holds `target`. A control made of
   * several elements, e.g. the pieces of a gizmo handle, says with
   * `isControl` which elements are its own: the pointer has left it only
   * when it is over none of them.
   */
  const handlersFor = (
    target: T,
    isControl?: (element: Element) => boolean,
  ) => ({
    onPointerDown: (event: PointerEvent<Element>) => {
      if (disabled || hold.current || !startsPointerHold(event)) return
      const { pointerId, currentTarget: element } = event
      // Recorded before the app is called: a release or a leave ends the
      // hold even if the app fails to start
      hold.current = { target, pointerId, element }
      setHeld(target)
      capturePointer(element, pointerId)
      onStart(target)
    },
    onPointerMove: (event: PointerEvent<Element>) => {
      if (hold.current?.pointerId !== event.pointerId) return
      if (primaryReleased(event) || !isPointerOn(event, isControl)) {
        stop(target)
      }
    },
    // Only a pointer that could not be captured leaves for the browser
    onPointerLeave: (_event: PointerEvent<Element>) => stop(target),
    onPointerUp: () => stop(target),
    onPointerCancel: () => stop(target),
    onLostPointerCapture: () => stop(target),
    onBlur: (_event: FocusEvent<Element>) => stop(target),
    onContextMenu: preventContextMenu,
  })

  /** Ends the running hold, if any, e.g. when the controls change */
  return { held, handlersFor, stop: stopAny }
}

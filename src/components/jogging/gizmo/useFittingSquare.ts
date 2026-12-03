import { type RefObject, useLayoutEffect, useRef, useState } from "react"

/**
 * The side, in whole px, of the largest square that fits in the element the
 * returned ref is put on, followed as the element resizes: 0 while the
 * element has no room
 */
export function useFittingSquare<T extends HTMLElement>(): [
  RefObject<T | null>,
  number,
] {
  const ref = useRef<T>(null)
  const [side, setSide] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = (width: number, height: number) =>
      setSide(Math.max(0, Math.floor(Math.min(width, height))))
    // Before the first paint, so that the square does not show at 0 px first
    measure(element.clientWidth, element.clientHeight)
    // Every browser has it, but not every test environment of an app (jsdom)
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width, entry.contentRect.height)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, side]
}

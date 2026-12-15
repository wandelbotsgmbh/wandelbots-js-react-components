import { fireEvent } from "@testing-library/react"
import { onTestFinished, vi } from "vitest"

/**
 * Says which element lies under the pointer, as the page does in a browser:
 * jsdom lays nothing out, and has no elementFromPoint
 */
export function pointerIsOver(
  element: Element | null,
  root: Document | ShadowRoot = document,
) {
  const elementFromPoint = vi.fn((_x: number, _y: number) => element)
  root.elementFromPoint = elementFromPoint
  onTestFinished(() => {
    Reflect.deleteProperty(root, "elementFromPoint")
  })
  return elementFromPoint
}

/** A move of the holding pointer, its primary button still down */
export const moveTo = (element: Element, init: object = {}) =>
  fireEvent.pointerMove(element, { pointerId: 1, buttons: 1, ...init })

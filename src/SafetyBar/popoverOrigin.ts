import type { ComponentProps } from "react"
import type { AnchoredPopup } from "../missing-in-hui/Popover"

/**
 * A point of an element, as MUI's `PopoverOrigin`: of the anchor
 * (`anchorOrigin`), or of the popover (`transformOrigin`). A number is a
 * distance in pixels from the top or the left.
 */
export interface PopoverOrigin {
  vertical: "top" | "center" | "bottom" | number
  horizontal: "left" | "center" | "right" | number
}

type Placement = Pick<
  ComponentProps<typeof AnchoredPopup>,
  "side" | "align" | "sideOffset" | "alignOffset"
>

/** The point of `rect` at `origin`, as a rectangle without a size */
export function pointOf(rect: DOMRect, origin: PopoverOrigin): DOMRect {
  const x =
    origin.horizontal === "left"
      ? rect.left
      : origin.horizontal === "center"
        ? rect.left + rect.width / 2
        : origin.horizontal === "right"
          ? rect.right
          : rect.left + origin.horizontal
  const y =
    origin.vertical === "top"
      ? rect.top
      : origin.vertical === "center"
        ? rect.top + rect.height / 2
        : origin.vertical === "bottom"
          ? rect.bottom
          : rect.top + origin.vertical
  return new DOMRect(x, y, 0, 0)
}

/**
 * The placement of a popup whose point `origin` is at its anchor point (a
 * point without a size): below the point and moved up, or above it, and
 * moved to the side.
 */
export function placementOf(origin: PopoverOrigin): Placement {
  const vertical: Placement =
    origin.vertical === "bottom"
      ? { side: "top", sideOffset: 0 }
      : origin.vertical === "top"
        ? { side: "bottom", sideOffset: 0 }
        : origin.vertical === "center"
          ? {
              side: "bottom",
              sideOffset: ({ positioner }) => -positioner.height / 2,
            }
          : { side: "bottom", sideOffset: -origin.vertical }
  const horizontal: Placement =
    origin.horizontal === "left"
      ? { align: "start", alignOffset: 0 }
      : origin.horizontal === "right"
        ? { align: "end", alignOffset: 0 }
        : origin.horizontal === "center"
          ? { align: "center", alignOffset: 0 }
          : { align: "start", alignOffset: -origin.horizontal }
  return { ...vertical, ...horizontal }
}

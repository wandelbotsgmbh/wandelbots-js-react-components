import { Popover as BasePopover } from "@base-ui/react/popover"
import { cn } from "@wandelbots/hui"
import type { ComponentProps } from "react"

// Missing in HUI: a popup next to an element, which the part opens and
// closes itself (MUI's Popper, and MUI's Popover as a hover card). Base UI's
// Popover places it; it takes no focus, and the part decides when it closes.
// The look is the one of HUI's popups (DropdownMenuContent, SelectContent).

type Positioner = ComponentProps<typeof BasePopover.Positioner>

export interface AnchoredPopupProps
  extends Omit<
    ComponentProps<typeof BasePopover.Popup>,
    "initialFocus" | "finalFocus"
  > {
  open: boolean
  /** The element, or a point (a virtual element), that the popup is next to */
  anchor: Positioner["anchor"]
  side?: Positioner["side"]
  align?: Positioner["align"]
  sideOffset?: Positioner["sideOffset"]
  alignOffset?: Positioner["alignOffset"]
  /** Classes of the positioner, such as its z-index */
  positionerClassName?: string
}

/**
 * A popup next to `anchor` while `open`. It moves no focus, and it does not
 * close by itself: a press outside or Esc changes nothing, the part that
 * shows it decides.
 */
export function AnchoredPopup({
  open,
  anchor,
  side = "bottom",
  align = "start",
  sideOffset = 4,
  alignOffset = 0,
  positionerClassName,
  className,
  children,
  ...props
}: AnchoredPopupProps) {
  return (
    <BasePopover.Root open={open}>
      <BasePopover.Portal>
        <BasePopover.Positioner
          anchor={anchor}
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          className={cn("z-50 outline-none", positionerClassName)}
        >
          <BasePopover.Popup
            initialFocus={false}
            finalFocus={false}
            className={cn(
              "box-border rounded-lg border border-solid border-border bg-popover text-popover-foreground shadow-lg outline-none",
              className,
            )}
            {...props}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

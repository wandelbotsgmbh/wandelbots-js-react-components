import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip"
import type { ReactElement, ReactNode } from "react"

// Missing in HUI: a tooltip (MUI's Tooltip). The look of the MUI theme of
// @wandelbots/mui: paper elevation 1, a border in the divider color, small
// text. The playground uses it.

export interface TooltipProps {
  /** The text of the tooltip */
  title: ReactNode
  /** The element that shows the tooltip on hover and on focus */
  children: ReactElement
}

/** A short text that shows while the pointer is over the element, or it has the focus */
export function Tooltip({ title, children }: TooltipProps) {
  return (
    <BaseTooltip.Provider>
      <BaseTooltip.Root>
        <BaseTooltip.Trigger render={children} />
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner sideOffset={8} className="z-50">
            <BaseTooltip.Popup className="box-border max-w-[260px] rounded-lg border border-solid border-border bg-background px-3 py-2 text-[10px] leading-[1.8em] font-light text-foreground">
              {title}
            </BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </BaseTooltip.Provider>
  )
}

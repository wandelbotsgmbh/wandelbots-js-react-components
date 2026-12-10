import { Separator } from "@base-ui/react/separator"
import { cn } from "@wandelbots/hui"
import type { ComponentProps } from "react"

// Missing in HUI: a divider (MUI's Divider). HUI has a separator only inside
// its menus (DropdownMenuSeparator, SelectSeparator).

export interface DividerProps extends ComponentProps<typeof Separator> {
  orientation?: "horizontal" | "vertical"
}

/** A line between parts: horizontal, or vertical in a row (as tall as the row) */
export function Divider({
  orientation = "horizontal",
  className,
  ...props
}: DividerProps) {
  return (
    <Separator
      orientation={orientation}
      className={cn(
        "m-0 shrink-0 border-0 bg-border",
        orientation === "vertical" ? "w-px self-stretch" : "h-px w-full",
        className,
      )}
      {...props}
    />
  )
}

import { cn } from "@wandelbots/hui"
import type { ComponentProps } from "react"

// Missing in HUI: a card (ElevationCard of @wandelbots/mui, elevation
// "surface"): paper elevation 5 with a border in the divider color. The
// playground uses it.

export interface CardProps extends ComponentProps<"div"> {
  /** The element: a `section` for a card with a heading */
  as?: "div" | "section"
}

/** A surface for a group of parts */
export function Card({ as: Element = "div", className, ...props }: CardProps) {
  return (
    <Element
      className={cn(
        "box-border rounded-lg border border-solid border-border bg-paper-elevation-5 text-foreground",
        className,
      )}
      {...props}
    />
  )
}

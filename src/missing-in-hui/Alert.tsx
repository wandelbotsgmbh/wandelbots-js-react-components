import { cn } from "@wandelbots/hui"
import { ErrorOutline } from "@wandelbots/icons/ErrorOutline"
import type { ComponentProps, ReactNode } from "react"

// Missing in HUI: an alert (MUI's Alert and AlertTitle). Only the severity
// that the library uses, "error". The colors are HUI's status family "error"
// (the tonal fill and its label color), not the alert tokens of the MUI
// theme.

export interface AlertProps extends Omit<ComponentProps<"div">, "title"> {
  /** The first line, in bold */
  title?: ReactNode
}

/** A message about an error, with an icon; a screen reader reads it at once */
export function Alert({ title, className, children, ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        "box-border flex gap-3 rounded-lg border border-solid border-status-error-border bg-status-error-tonal px-4 py-3 text-sm leading-[1.43] text-status-error-tonal-fg",
        className,
      )}
      {...props}
    >
      <ErrorOutline
        size={22}
        aria-hidden
        className="shrink-0 text-status-error"
      />
      <div className="min-w-0 flex-1 pt-px">
        {title && <div className="mb-1 text-base font-medium">{title}</div>}
        {children}
      </div>
    </div>
  )
}

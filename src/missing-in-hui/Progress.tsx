import { Progress } from "@base-ui/react/progress"
import { cn } from "@wandelbots/hui"
import type { ComponentProps } from "react"

// Missing in HUI: progress indicators for a time that nobody knows (MUI's
// CircularProgress and LinearProgress without a value). Base UI's Progress
// gives the role "progressbar"; the drawing is own.

type ProgressProps = Omit<ComponentProps<typeof Progress.Root>, "value">

export interface CircularProgressProps extends ProgressProps {
  /** The width and the height in pixels. Default: 40, as MUI's. */
  size?: number
}

/** A turning circle in the primary color */
export function CircularProgress({
  size = 40,
  className,
  style,
  ...props
}: CircularProgressProps) {
  return (
    <Progress.Root
      value={null}
      className={cn("inline-flex shrink-0 text-primary", className)}
      style={{ width: size, height: size, ...style }}
      {...props}
    >
      <svg
        viewBox="22 22 44 44"
        className="size-full animate-spin"
        aria-hidden="true"
      >
        <circle
          cx="44"
          cy="44"
          r="20.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeDasharray="80 200"
        />
      </svg>
    </Progress.Root>
  )
}

/** A thin bar with a part that runs from the start to the end */
export function LinearProgress({ className, ...props }: ProgressProps) {
  return (
    <Progress.Root
      value={null}
      className={cn("relative block h-1 overflow-hidden", className)}
      {...props}
    >
      <Progress.Track className="absolute inset-0 overflow-hidden bg-primary/30">
        <span className="absolute inset-y-0 left-0 w-2/5 animate-progress-indeterminate bg-primary" />
      </Progress.Track>
    </Progress.Root>
  )
}

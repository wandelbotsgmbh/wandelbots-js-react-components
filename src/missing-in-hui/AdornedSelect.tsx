import {
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  type SelectTriggerProps,
  SelectValue,
} from "@wandelbots/hui"
import { type ReactNode, useId } from "react"

// Missing in HUI: a select with its label in the field (AdornedSelect of
// @wandelbots/mui, and the one that the library had in
// src/components/experimental/utils/). Built from HUI's Select. HUI's
// SelectValue shows the raw value, so this one looks up the label of the
// value itself.

export interface AdornedSelectItem {
  value: string
  label: ReactNode
}

export interface AdornedSelectProps {
  /** A small label in the field, above the value. It also names the field. */
  label?: ReactNode
  /** The name of the field when it has no label */
  "aria-label"?: string
  /** Shown while no value is selected */
  placeholder?: ReactNode
  value: string | null
  onValueChange: (value: string) => void
  items: readonly AdornedSelectItem[]
  disabled?: boolean
  /** At the end of the field, before the arrow, such as a progress circle */
  endAdornment?: ReactNode
  size?: SelectTriggerProps["size"]
  /** Classes of the field */
  className?: string
}

/** A select field with its label in the field */
export function AdornedSelect({
  label,
  "aria-label": ariaLabel,
  placeholder,
  value,
  onValueChange,
  items,
  disabled,
  endAdornment,
  size,
  className,
}: AdornedSelectProps) {
  const labelId = useId()

  function labelOf(itemValue: unknown): ReactNode {
    const item = items.find((candidate) => candidate.value === itemValue)
    if (item) return item.label
    return itemValue == null || itemValue === ""
      ? placeholder
      : String(itemValue)
  }

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next)
      }}
      disabled={disabled}
    >
      <SelectTrigger
        size={size}
        aria-label={label ? undefined : ariaLabel}
        aria-labelledby={label ? labelId : undefined}
        className={cn("w-full", label && "h-auto min-h-12 py-1.5", className)}
      >
        <span className="flex min-w-0 flex-1 flex-col items-start">
          {label && (
            <span
              id={labelId}
              className="text-[12px] leading-4 text-muted-foreground"
            >
              {label}
            </span>
          )}
          <SelectValue className="max-w-full">{labelOf}</SelectValue>
        </span>
        {endAdornment}
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

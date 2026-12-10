import { cn } from "@wandelbots/hui"
import { cva, type VariantProps } from "class-variance-authority"
import { type ComponentProps, type ReactNode, useId } from "react"

// Missing in HUI: a text field (MUI's TextField, also with adornments, and
// AdornedTextField of @wandelbots/mui with its label in the field). The frame
// is the one of HUI's ComboboxInput and SelectTrigger (the classes are copied:
// HUI does not export them), so that a text field and a select look the same.

const fieldVariants = cva(
  "box-border flex w-full min-w-0 items-center gap-2 rounded-lg border border-solid border-input bg-transparent text-foreground transition-colors hover:border-input-hover focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background has-[[aria-invalid=true]]:border-destructive has-[:disabled]:pointer-events-none has-[:disabled]:border-transparent has-[:disabled]:bg-disabled-background has-[:disabled]:text-disabled [&_svg]:shrink-0",
  {
    variants: {
      size: {
        sm: "min-h-[30px] px-[10px] text-[13px]",
        default: "min-h-[36px] px-[12px] text-[14px]",
      },
    },
    defaultVariants: { size: "default" },
  },
)

export interface TextFieldProps
  extends Omit<ComponentProps<"input">, "size">,
    VariantProps<typeof fieldVariants> {
  /** A small label in the field, above the text (the look of AdornedTextField) */
  label?: ReactNode
  /** At the start of the field, such as an icon */
  startAdornment?: ReactNode
  /** At the end of the field, such as a clear button */
  endAdornment?: ReactNode
  /** Classes of the `<input>`; `className` and `style` go to the field */
  inputClassName?: string
  /**
   * Props of the field around the input and the adornments, such as its
   * `ref` (the anchor of a popup), or `onClick` and `onKeyDown` for the
   * input and the adornments (as the root of MUI's TextField)
   */
  fieldProps?: Omit<ComponentProps<"div">, "className" | "style" | "children">
}

/** A text input in a frame, with an optional label and adornments */
export function TextField({
  label,
  startAdornment,
  endAdornment,
  size,
  className,
  style,
  inputClassName,
  fieldProps,
  id: idProp,
  ...props
}: TextFieldProps) {
  const generatedId = useId()
  const id = idProp ?? generatedId
  const input = (
    <input
      id={id}
      className={cn(
        "m-0 h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 [font:inherit] text-inherit outline-none placeholder:text-muted-foreground disabled:text-disabled",
        inputClassName,
      )}
      {...props}
    />
  )
  return (
    <div
      data-slot="text-field"
      {...fieldProps}
      className={cn(fieldVariants({ size }), label && "py-1", className)}
      style={style}
    >
      {startAdornment && (
        <span
          data-slot="start-adornment"
          className="flex items-center text-icon-active"
        >
          {startAdornment}
        </span>
      )}
      {label ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <label
            htmlFor={id}
            className="text-[12px] leading-4 text-muted-foreground"
          >
            {label}
          </label>
          {input}
        </span>
      ) : (
        input
      )}
      {endAdornment && (
        <span
          data-slot="end-adornment"
          className="flex items-center text-icon-active"
        >
          {endAdornment}
        </span>
      )}
    </div>
  )
}

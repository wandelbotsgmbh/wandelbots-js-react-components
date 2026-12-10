import { Toggle } from "@base-ui/react/toggle"
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group"
import { cn } from "@wandelbots/hui"
import { cva, type VariantProps } from "class-variance-authority"
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
} from "react"

// Missing in HUI: a group of toggle buttons of which one is pressed (MUI's
// ToggleButtonGroup with `exclusive`). Two looks of the MUI theme:
// `segmented` (the buttons on one surface, as the jogging panel has them)
// and `outlined` (MUI's default look).

const groupVariants = cva("inline-flex max-w-full", {
  variants: {
    variant: {
      segmented: "box-border gap-1 rounded-md bg-paper-elevation-8 p-1",
      outlined: "",
    },
  },
  defaultVariants: { variant: "outlined" },
})

const itemVariants = cva(
  "box-border inline-flex min-w-0 cursor-pointer appearance-none items-center justify-center gap-2 whitespace-nowrap border-0 bg-transparent font-medium [font-family:inherit] text-icon-active transition-colors outline-none select-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-pressed:bg-action-selected data-pressed:text-foreground data-disabled:pointer-events-none data-disabled:text-disabled",
  {
    variants: {
      variant: {
        // The outer corners round, the inner ones less
        segmented: "flex-1 rounded-[4px] first:rounded-l-md last:rounded-r-md",
        // One frame: the buttons share their borders
        outlined:
          "-ml-px border border-solid border-border first:ml-0 first:rounded-l-lg last:rounded-r-lg",
      },
      // As MUI's toggle buttons in the theme of @wandelbots/mui: the same
      // height and padding, the small ones with a smaller text
      size: {
        small: "h-9 px-4 text-[13px]",
        medium: "h-9 px-4 text-sm",
      },
    },
    defaultVariants: { variant: "outlined", size: "medium" },
  },
)

type ItemStyle = VariantProps<typeof itemVariants>
const ItemStyleContext = createContext<ItemStyle>({})

export interface ToggleGroupProps
  extends Omit<
      ComponentProps<typeof BaseToggleGroup>,
      "value" | "defaultValue" | "onValueChange" | "multiple"
    >,
    ItemStyle {
  /** The value of the pressed button */
  value: string
  /** Another button was pressed. A press of the pressed button changes nothing. */
  onValueChange: (value: string) => void
  children: ReactNode
}

/** A row of buttons of which exactly one is pressed */
export function ToggleGroup({
  value,
  onValueChange,
  variant,
  size,
  className,
  children,
  ...props
}: ToggleGroupProps) {
  return (
    <BaseToggleGroup
      value={[value]}
      onValueChange={(values) => {
        // Base UI unpresses the pressed button on a second press
        const next = values[0]
        if (next !== undefined && next !== value) onValueChange(next)
      }}
      className={cn(groupVariants({ variant }), className)}
      {...props}
    >
      <ItemStyleContext.Provider value={{ variant, size }}>
        {children}
      </ItemStyleContext.Provider>
    </BaseToggleGroup>
  )
}

export interface ToggleGroupItemProps extends ComponentProps<typeof Toggle> {
  value: string
}

export function ToggleGroupItem({ className, ...props }: ToggleGroupItemProps) {
  const style = useContext(ItemStyleContext)
  return <Toggle className={cn(itemVariants(style), className)} {...props} />
}

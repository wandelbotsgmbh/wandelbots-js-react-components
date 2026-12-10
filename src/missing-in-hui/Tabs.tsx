import { Tabs as BaseTabs } from "@base-ui/react/tabs"
import { cn } from "@wandelbots/hui"
import type { ComponentProps } from "react"

// Missing in HUI: tabs (MUI's Tabs and Tab, variant "fullWidth"). The look of
// the MUI theme of @wandelbots/mui: the list on paper elevation 1 (HUI's
// --background), the labels in text/secondary, the active one in
// text/primary with a 2px line in the primary color under it.

export function Tabs(props: ComponentProps<typeof BaseTabs.Root>) {
  return <BaseTabs.Root {...props} />
}

/** The row of tabs, each as wide as the others, with the line under the active tab */
export function TabsList({
  className,
  children,
  ...props
}: ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      className={cn("relative z-0 flex shrink-0 bg-background", className)}
      {...props}
    >
      {children}
      <BaseTabs.Indicator className="absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) bg-primary transition-[translate,width] duration-200 ease-in-out" />
    </BaseTabs.List>
  )
}

export function Tab({
  className,
  ...props
}: ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      className={cn(
        "box-border flex min-h-12 min-w-0 flex-1 cursor-pointer appearance-none items-center justify-center gap-2 border-0 bg-transparent px-4 py-3 text-sm leading-tight font-medium text-muted-foreground [font-family:inherit] outline-none transition-colors select-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-active:text-foreground data-disabled:pointer-events-none data-disabled:text-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  )
}

import { cn } from "@wandelbots/hui"
import { cva, type VariantProps } from "class-variance-authority"
import type { HTMLAttributes } from "react"

// Missing in HUI: text styles (MUI's Typography). The sizes, weights and line
// heights of the MUI theme of @wandelbots/mui, so that the texts look as
// before. No letter spacing but the one of `caption`: MUI leaves its letter
// spacings out for a font other than Roboto. `m-0`: without a preflight, <p>
// and <h1>–<h6> have the margins of the browser.
export const textVariants = cva(
  "m-0 [font-family:var(--wb-font-family-body)]",
  {
    variants: {
      variant: {
        body1: "text-base leading-normal font-medium",
        body2: "text-sm leading-[1.43] font-normal",
        caption: "text-xs leading-[1.66] font-normal tracking-[0.4px]",
        subtitle1: "text-base leading-[1.75] font-medium",
        subtitle2: "text-sm leading-[1.57] font-medium",
        h5: "text-2xl leading-[1.334] font-medium",
        h6: "text-xl leading-[1.6] font-medium",
      },
      tone: {
        inherit: "",
        primary: "text-foreground",
        secondary: "text-muted-foreground",
        disabled: "text-text-disabled",
        error: "text-destructive",
      },
      noWrap: {
        true: "truncate",
        false: "",
      },
    },
    defaultVariants: {
      variant: "body1",
      tone: "inherit",
      noWrap: false,
    },
  },
)

type TextVariant = NonNullable<VariantProps<typeof textVariants>["variant"]>

type TextElement =
  | "p"
  | "span"
  | "div"
  | "label"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"

/** The element of each variant, as MUI's Typography chooses it */
const ELEMENTS: Record<TextVariant, TextElement> = {
  body1: "p",
  body2: "p",
  caption: "span",
  subtitle1: "h6",
  subtitle2: "h6",
  h5: "h5",
  h6: "h6",
}

export interface TextProps
  extends HTMLAttributes<HTMLElement>,
    VariantProps<typeof textVariants> {
  /** The element; default: the one of the variant (a heading for subtitle1, subtitle2, h5 and h6) */
  as?: TextElement
}

/** A text in one of the text styles of the design system */
export function Text({
  as,
  variant,
  tone,
  noWrap,
  className,
  ...props
}: TextProps) {
  const Element = as ?? ELEMENTS[variant ?? "body1"]
  return (
    <Element
      className={cn(textVariants({ variant, tone, noWrap }), className)}
      {...props}
    />
  )
}

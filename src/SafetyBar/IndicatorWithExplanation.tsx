import { cn } from "@wandelbots/hui"
import { observer, useLocalObservable } from "mobx-react-lite"
import type { ComponentType, ReactNode, SVGAttributes } from "react"
import { AnchoredPopup } from "../missing-in-hui/Popover"
import { Text } from "../missing-in-hui/Text"
import type { PopoverOrigin } from "./popoverOrigin"
import { placementOf, pointOf } from "./popoverOrigin"

export type IndicatorWithExplanationProps = {
  id: string
  icon: ComponentType<SVGAttributes<SVGElement>>
  /** The Tailwind class of the color of the icon, the label and the name, such as `text-warning` */
  colorClassName: string
  title?: ReactNode
  name: ReactNode
  label?: ReactNode
  explanation: ReactNode
  literalValue?: string
  anchorOrigin?: PopoverOrigin
  transformOrigin?: PopoverOrigin
}

/** The point of the icon where the explanation starts (as MUI's Popover) */
const DEFAULT_ANCHOR_ORIGIN: PopoverOrigin = {
  vertical: "bottom",
  horizontal: "left",
}
/** The point of the explanation that is at that point */
const DEFAULT_TRANSFORM_ORIGIN: PopoverOrigin = {
  vertical: "top",
  horizontal: "left",
}

export const IndicatorWithExplanation = observer(
  ({
    id,
    icon: Icon,
    colorClassName,
    title,
    name,
    label,
    explanation,
    literalValue,
    anchorOrigin = DEFAULT_ANCHOR_ORIGIN,
    transformOrigin = DEFAULT_TRANSFORM_ORIGIN,
  }: IndicatorWithExplanationProps) => {
    const state = useLocalObservable(() => ({
      anchorEl: null as HTMLElement | null,

      get isPopoverOpen() {
        return !!state.anchorEl
      },

      openPopover(event: React.MouseEvent<HTMLElement>) {
        state.anchorEl = event.currentTarget
      },

      closePopover() {
        state.anchorEl = null
      },
    }))
    const anchorEl = state.anchorEl

    return (
      <>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the explanation opens on hover, as before */}
        <div
          aria-owns={state.isPopoverOpen ? id : undefined}
          aria-haspopup="true"
          onMouseEnter={state.openPopover}
          onMouseLeave={state.closePopover}
          className={cn("flex cursor-pointer flex-row gap-2", colorClassName)}
        >
          <Icon
            aria-hidden
            className="size-6 shrink-0 fill-current select-none"
          />
          {label && <div>{label}</div>}
        </div>
        <AnchoredPopup
          id={id}
          open={state.isPopoverOpen && anchorEl !== null}
          // A point of the icon, as MUI's anchorOrigin
          anchor={
            anchorEl && {
              contextElement: anchorEl,
              getBoundingClientRect: () =>
                pointOf(anchorEl.getBoundingClientRect(), anchorOrigin),
            }
          }
          {...placementOf(transformOrigin)}
          // The pointer leaves the icon, and the explanation closes
          className="pointer-events-none"
        >
          <div className="box-border flex max-w-[450px] flex-col gap-4 p-4 break-words">
            <div>
              {title && (
                <Text as="span" className="text-sm">
                  {`${title}: `}
                </Text>
              )}
              <Text
                as="span"
                className={cn("text-sm font-bold", colorClassName)}
              >
                {name}
              </Text>
            </div>

            <Text className="text-sm">{explanation}</Text>

            {literalValue && <Text className="text-xs">{literalValue}</Text>}
          </div>
        </AnchoredPopup>
      </>
    )
  },
)

export default IndicatorWithExplanation

import { cn, Slider } from "@wandelbots/hui"
import isNumber from "lodash-es/isNumber.js"
import { observer } from "mobx-react-lite"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { externalizeComponent } from "../externalizeComponent"
import { Text } from "../missing-in-hui/Text"
import { velocitySliderLegendColor } from "./jogging/joggingColors"
import type { JoggingStore } from "./jogging/JoggingStore"

type VelocitySliderProps = {
  min: number
  max: number
  velocity: number
  onVelocityChange: (newVelocity: number, useDegree: boolean) => void
  disabled?: boolean
  renderValue?: (value: number) => ReactNode
  useDegree: boolean
  store: JoggingStore
}

/** A slider for controlling the movement velocity of a robot */
export const VelocitySlider = externalizeComponent(
  observer((props: VelocitySliderProps) => {
    const { store } = props
    const { t } = useTranslation()

    function onSliderChange(newVelocity: number | readonly number[]) {
      if (newVelocity === props.velocity || !isNumber(newVelocity)) return

      props.onVelocityChange(newVelocity, props.useDegree)
    }

    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
      <div
        className="flex flex-row items-center gap-4"
        data-testid="velocity-slider"
        aria-label="velocity-slider"
      >
        {store.showVelocityLegend && (
          <Text
            className="text-sm"
            style={{ color: velocitySliderLegendColor }}
          >
            {t("Jogging.Velocity.bt")}
          </Text>
        )}
        <Slider
          value={props.velocity}
          variant="secondary"
          onValueChange={onSliderChange}
          min={props.min}
          max={props.max}
          disabled={props.disabled}
          className="min-w-0 flex-1"
        />
        {store.showVelocitySliderLabel &&
          (props.renderValue ? (
            props.renderValue(props.velocity)
          ) : (
            <VelocitySliderLabel value={props.velocity.toString()} />
          ))}
      </div>
    )
  }),
)

type VelocitySliderLabelProps = {
  value: string
  /** Classes of the label, added to its own */
  className?: string
}

export function VelocitySliderLabel({
  value,
  className,
}: VelocitySliderLabelProps) {
  return (
    <div
      className={cn(
        "box-border flex min-w-[111px] flex-row items-center justify-center gap-[5px] rounded-lg bg-paper-elevation-8 px-3 py-1.5",
        className,
      )}
    >
      <Text
        as="span"
        className="text-right text-sm whitespace-nowrap text-foreground opacity-80"
      >
        {value}
      </Text>
    </div>
  )
}

export default VelocitySlider

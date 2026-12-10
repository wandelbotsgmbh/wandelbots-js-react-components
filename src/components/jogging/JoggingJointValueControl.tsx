import { cn, Slider } from "@wandelbots/hui"
import { ChevronLeftFilled } from "@wandelbots/icons/ChevronLeftFilled"
import { ChevronRightFilled } from "@wandelbots/icons/ChevronRightFilled"
import { radiansToDegrees } from "@wandelbots/nova-js"
import throttle from "lodash-es/throttle.js"
import { observer, useLocalObservable } from "mobx-react-lite"
import { type ComponentProps, type PointerEvent, useState } from "react"
import { useTranslation } from "react-i18next"
import { externalizeComponent } from "../../externalizeComponent"
import { useAnimationFrame } from "../utils/hooks"
import { jointArrowColor } from "./joggingColors"

type JoggingJointValueControlProps = {
  startJogging: (direction: "-" | "+") => void
  stopJogging: () => void
  lowerLimit?: number
  upperLimit?: number
  useDegree: boolean
  getValue: () => number | undefined
  disabled?: boolean
} & Omit<ComponentProps<"div">, "children">

/** A input widget to control an individual joint */
export const JoggingJointValueControl = externalizeComponent(
  observer(
    ({
      startJogging,
      stopJogging,
      lowerLimit,
      upperLimit,
      useDegree,
      getValue,
      disabled,
      ...rest
    }: JoggingJointValueControlProps) => {
      const { t } = useTranslation()
      const [currentValue, setCurrentValue] = useState<number | undefined>()

      const state = useLocalObservable(() => ({
        activeJoggingDir: null as "-" | "+" | null,

        startJogging(dir: "-" | "+") {
          this.activeJoggingDir = dir
          startJogging(dir)
        },

        stopJogging() {
          this.activeJoggingDir = null
          stopJogging()
        },
      }))

      const updateValue = throttle(() => {
        const newValue = useDegree ? convertToDegree(getValue()) : getValue()
        if (
          newValue === undefined ||
          currentValue === undefined ||
          Math.abs(currentValue - newValue) > 1e-9
        ) {
          setCurrentValue(newValue)
        }
      }, 50)

      useAnimationFrame(updateValue)

      function convertToDegree(value: number | undefined) {
        if (value === undefined) {
          return undefined
        }
        return radiansToDegrees(value)
      }

      function onPointerDownMinus(ev: PointerEvent) {
        // Stop right click from triggering jog
        if (ev.button === 0) state.startJogging("-")
      }

      function onPointerDownPlus(ev: PointerEvent) {
        if (ev.button === 0) state.startJogging("+")
      }

      function onPointerUp(ev: PointerEvent) {
        state.stopJogging()
      }

      function onPointerOut(ev: PointerEvent) {
        state.stopJogging()
      }

      function formatDegrees(value: number | undefined, precision = 1) {
        if (value === undefined || Number.isNaN(value)) return ""

        const output = t("General.degree.variable", {
          amount: value.toFixed(precision),
        })

        if (value > 0 && precision === 0) {
          return `+${output}`
        } else {
          return output
        }
      }
      function formatMm(value: number | undefined, precision = 1) {
        if (value === undefined || Number.isNaN(value)) return ""

        const output = t("General.mm.variable", {
          amount: value.toFixed(precision),
        })

        if (value > 0 && precision === 0) {
          return `+${output}`
        } else {
          return output
        }
      }

      function buttonClassName(direction: "-" | "+") {
        return cn(
          "box-border flex w-[52px] shrink-0 cursor-pointer appearance-none items-center justify-center border-0 bg-paper-elevation-11 p-0 text-foreground outline-none hover:bg-paper-elevation-9 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-paper-elevation-4 active:text-paper-elevation-11 disabled:pointer-events-none disabled:bg-paper-elevation-11 disabled:text-disabled [&_svg]:pointer-events-none",
          state.activeJoggingDir === direction &&
            "bg-paper-elevation-4 text-paper-elevation-11",
        )
      }

      const lowerLabel = useDegree
        ? formatDegrees(convertToDegree(lowerLimit), 0)
        : formatMm(lowerLimit)
      const upperLabel = useDegree
        ? formatDegrees(convertToDegree(upperLimit), 0)
        : formatMm(upperLimit)

      return (
        <div
          {...rest}
          className={cn(
            "flex h-16 w-full max-w-[260px] flex-row",
            rest.className,
          )}
        >
          <button
            type="button"
            onPointerDown={onPointerDownMinus}
            onPointerUp={onPointerUp}
            onPointerOut={onPointerOut}
            disabled={disabled}
            className={cn(buttonClassName("-"), "rounded-l-2xl")}
          >
            <ChevronLeftFilled size={42} style={{ color: jointArrowColor }} />
          </button>

          <div className="z-[1] box-border flex min-w-0 flex-1 flex-col items-center justify-center bg-paper-elevation-11 px-5">
            <p
              className={cn(
                "m-0 min-w-20 text-center text-[15px] leading-normal font-bold tabular-nums",
                disabled ? "text-disabled" : "text-foreground",
              )}
            >
              {useDegree ? formatDegrees(currentValue) : formatMm(currentValue)}
            </p>

            {/* Only shows the position: the buttons move the joint */}
            <Slider
              disabled
              aria-label="Joint position"
              size="small"
              min={useDegree ? convertToDegree(lowerLimit) : lowerLimit}
              max={useDegree ? convertToDegree(upperLimit) : upperLimit}
              value={currentValue || 0}
              className="mt-1"
            />
            {lowerLimit !== undefined && upperLimit !== undefined && (
              <div
                className={cn(
                  "mt-1 flex w-full justify-between text-xs leading-none",
                  disabled ? "text-disabled" : "text-muted-foreground",
                )}
              >
                <span>{lowerLabel}</span>
                <span>{upperLabel}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onPointerDown={onPointerDownPlus}
            onPointerUp={onPointerUp}
            onPointerOut={onPointerOut}
            disabled={disabled}
            className={cn(buttonClassName("+"), "rounded-r-2xl")}
          >
            <ChevronRightFilled size={42} style={{ color: jointArrowColor }} />
          </button>
        </div>
      )
    },
  ),
)

export default JoggingJointValueControl

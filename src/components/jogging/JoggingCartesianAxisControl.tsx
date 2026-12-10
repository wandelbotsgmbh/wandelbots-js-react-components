import { cn } from "@wandelbots/hui"
import { observer } from "mobx-react-lite"
import {
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react"
import { externalizeComponent } from "../../externalizeComponent"
import JogMinus from "../../icons/jog-minus.svg"
import JogPlus from "../../icons/jog-plus.svg"
import { useAnimationFrame } from "../utils/hooks"
import type { AxisControlComponentColors } from "./joggingColors"
import type { JoggingDirection } from "./JoggingStore"

type JoggingCartesianAxisControlProps = {
  colors?: AxisControlComponentColors
  label: ReactNode
  getDisplayedValue: () => string
  startJogging: (direction: JoggingDirection) => void
  stopJogging: () => void
  disabled?: boolean
  /** If set, the corresponding button will be rendered in the pressed state */
  activeJoggingDirection?: JoggingDirection
} & Omit<ComponentProps<"div">, "children">

/** A input widget to control an individual cartesian axis */
export const JoggingCartesianAxisControl = externalizeComponent(
  observer(
    ({
      colors,
      label,
      getDisplayedValue,
      startJogging,
      stopJogging,
      disabled,
      activeJoggingDirection,
      ...rest
    }: JoggingCartesianAxisControlProps) => {
      useAnimationFrame(() => {
        const displayValue = getDisplayedValue()
        const element = valueContainerRef.current
        if (!element) return

        element.textContent = displayValue
      })

      const [localActiveJoggingDirection, setLocalActiveJoggingDirection] =
        useState<JoggingDirection | null>(null)

      // Trigger pointer "release" events because e.g. firefox does not trigger pointer events as soon as a component is disabled
      // biome-ignore lint/correctness/useExhaustiveDependencies: pre-biome code
      useEffect(() => {
        if (!disabled) {
          return
        }
        onPointerUpOrOut()
      }, [disabled])

      // Handle both controlled and uncontrolled states
      const showJoggingDirection =
        activeJoggingDirection || localActiveJoggingDirection

      const valueContainerRef = useRef<HTMLParagraphElement>(null)

      if (!colors) {
        colors = {
          color: "#fff",
          backgroundColor: "#000",
          borderColor: "#000",
          buttonBackgroundColor: {
            disabled: "#000",
            default: "#000",
            hovered: "#000",
            pressed: "#000",
          },
          labelColor: "#000",
        }
      }

      const borderColor = showJoggingDirection
        ? colors.buttonBackgroundColor?.pressed
        : colors.borderColor

      // The colors of the axis, for the classes below
      const colorVariables = {
        "--jog-color": colors.color,
        "--jog-background": colors.backgroundColor,
        "--jog-border": borderColor ?? "#fff",
        "--jog-button": colors.buttonBackgroundColor?.default,
        "--jog-button-hovered": colors.buttonBackgroundColor?.hovered,
        "--jog-button-pressed": colors.buttonBackgroundColor?.pressed,
        "--jog-button-disabled": colors.buttonBackgroundColor?.disabled,
      } as CSSProperties

      function buttonClassName(direction: JoggingDirection) {
        return cn(
          "box-border flex w-[55px] shrink-0 cursor-pointer appearance-none items-center justify-center border-0 border-solid border-(--jog-border) p-3 text-(--jog-color) outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:[&_path]:fill-disabled [&_path]:fill-(--jog-color) [&_svg]:pointer-events-none",
          showJoggingDirection === direction
            ? "bg-(--jog-button-pressed) [&_path]:fill-(--jog-background)"
            : "bg-(--jog-button) hover:bg-(--jog-button-hovered) active:bg-(--jog-button-pressed) disabled:bg-(--jog-button-disabled) active:[&_path]:fill-(--jog-background)",
        )
      }

      function onPointerDown(ev: PointerEvent, direction: JoggingDirection) {
        if (disabled) {
          return
        }

        if (ev.button === 0) {
          setLocalActiveJoggingDirection(direction)
          startJogging(direction)
        }
      }

      function onPointerUpOrOut() {
        setLocalActiveJoggingDirection(null)
        stopJogging()
      }

      return (
        <div
          {...rest}
          className={cn("flex h-16 flex-row justify-center", rest.className)}
          style={{ ...colorVariables, ...rest.style }}
        >
          <button
            type="button"
            disabled={disabled}
            onPointerDown={(ev) => onPointerDown(ev, "-")}
            onPointerUp={onPointerUpOrOut}
            onPointerOut={onPointerUpOrOut}
            className={cn(
              buttonClassName("-"),
              "rounded-l-2xl border-y-2 border-l-2",
            )}
          >
            <JogMinus />
          </button>

          <div className="box-border flex w-[150px] flex-col items-center justify-center gap-1.5 border-x-0 border-y-2 border-solid border-(--jog-border) bg-(--jog-background) opacity-90">
            <div
              className={cn(
                "flex h-[22px] flex-row items-center justify-center gap-2 font-bold text-(--jog-color) select-none [&_*]:font-bold",
                disabled && "[&_*]:text-disabled! [&_path]:fill-disabled!",
              )}
            >
              {label}
            </div>
            <p
              className={cn(
                "m-0 h-[22px] min-w-20 text-center text-[15px] leading-normal font-bold tabular-nums",
                disabled ? "text-disabled" : "text-(--jog-color)",
              )}
              ref={valueContainerRef}
            >
              {getDisplayedValue()}
            </p>
          </div>

          <button
            type="button"
            disabled={disabled}
            onPointerDown={(ev) => onPointerDown(ev, "+")}
            onPointerUp={onPointerUpOrOut}
            onPointerOut={onPointerUpOrOut}
            className={cn(
              buttonClassName("+"),
              "rounded-r-2xl border-y-2 border-r-2",
            )}
          >
            <JogPlus />
          </button>
        </div>
      )
    },
  ),
)

export default JoggingCartesianAxisControl

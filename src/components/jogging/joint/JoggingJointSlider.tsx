import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import { useTheme } from "@mui/material/styles"
import Typography from "@mui/material/Typography"
import { type PointerEvent, useEffect, useRef, useState } from "react"
import { externalizeComponent } from "../../../externalizeComponent"
import type { JogDirection } from "../jogHandle"
import {
  formatJointLimit,
  formatJointValue,
  fractionOf,
  jointSliderRange,
  jointUnit,
  shownJointValue,
  valueAt,
  zeroFraction,
} from "./jointJog"
import {
  capturePointer,
  preventContextMenu,
  primaryReleased,
  startsPointerHold,
} from "../holdSafety"
import { isPointerWithin } from "./isPointerWithin"
import {
  JointSliderTrack,
  KNOB_CLASS,
  knobHalo,
  THUMB_SIZE,
} from "./JointSliderTrack"
import { useJointJogHold } from "./useJointJogHold"

/**
 * Props of {@link JoggingJointSlider}
 */
export type JoggingJointSliderProps = {
  /** Short name of the joint, e.g. "J1" */
  label: string
  /** What the joint is, e.g. "Base", shown after the label */
  name?: string
  /** The joint's live position, in NOVA's units: radians, or mm for a linear axis */
  value: number
  /**
   * The joint's lower limit, the left end of the track. A revolute joint
   * with one limit spans one turn from it, and without limits the turn it
   * stands in. A linear axis needs both limits to be jogged with the slider:
   * without them, it only shows its value.
   */
  min?: number
  /** The joint's upper limit, the right end of the track: see `min` */
  max?: number
  /** A linear axis, in mm. Defaults to a revolute joint, in radians. */
  linear?: boolean
  /** How a revolute joint is shown: in degrees (default) or radians */
  angleUnit?: "deg" | "rad"
  /**
   * The knob was dragged: jog the joint in `direction` until `onJogStop`.
   * The joint stops on its own once it gets to the goal, and starts again
   * when the goal moves on, so one drag can bring several starts and stops,
   * always in turn.
   *
   * When the goal passes the joint, onJogStop and the onJogStart of the
   * other way come in the same event. An app whose jog commands are
   * asynchronous must apply them in that order, and must not tear down its
   * jogging connection on that stop.
   */
  onJogStart: (direction: JogDirection) => void
  /**
   * The joint must stop: it got to its goal, the knob was let go, or the
   * pointer left the slider
   */
  onJogStop: () => void
  disabled?: boolean
}

/**
 * How close (px) to the joint a goal counts as there, and does not jog it:
 * the pointer's jitter must not. A mouse or pen keeps still, so a goal a
 * pixel off jogs the joint (4 px would be over 10° on a joint with a wide
 * range). A finger trembles by a few pixels, and lands less precisely than
 * that anyway.
 */
function deadZonePx(pointerType: string): number {
  return pointerType === "mouse" || pointerType === "pen" ? 1 : 4
}

/**
 * How far (px) from the knob's middle a press grabs it: the knob and a
 * pixel or two around it for a mouse or pen, and 44 px across for a finger,
 * which covers more than the knob and lands less precisely
 */
function grabRadiusPx(pointerType: string): number {
  return pointerType === "mouse" || pointerType === "pen"
    ? THUMB_SIZE / 2 + 2
    : 22
}

/**
 * How far (px) off the slider the pointer that holds it may stray before it
 * has left it, which ends the hold as a release does: half a thumb, by which
 * the thumb overhangs the track at a limit. A drag to a limit overshoots the
 * end of the track, and a finger wanders off a strip as narrow as the
 * slider. The press itself must be on the slider.
 */
const LEAVE_MARGIN_PX = 8

/**
 * One joint as a slider across its limits, with the knob at the joint's
 * value and the limits at its ends. Hovering the track shows the goal under
 * the pointer, before the joint's value. Only the knob is held: dragging it jogs the joint toward
 * where it is dragged, until it gets there, the knob is let go, or the
 * pointer leaves the slider. The knob is held where it was pressed, so a
 * press beside its middle moves nothing; a press on the track beside the
 * knob does nothing. While held, the goal follows the pointer, and the joint
 * turns around when the goal passes it.
 * Only a pointer jogs: the keyboard reaches the slider, which says the
 * joint's value, but an arrow key on it moves nothing.
 *
 * An app shows one slider per joint. It moves nothing itself: onJogStart and
 * onJogStop leave that to the app, which also keeps to one joint at a time.
 */
export const JoggingJointSlider = externalizeComponent(
  ({
    label,
    name,
    value,
    min,
    max,
    linear = false,
    angleUnit = "deg",
    onJogStart,
    onJogStop,
    disabled = false,
  }: JoggingJointSliderProps) => {
    const theme = useTheme()
    const rail = useRef<HTMLDivElement>(null)
    const { hold, isHolding, holdingPointer, begin, moveGoal, end } =
      useJointJogHold({ value, onJogStart, onJogStop, disabled })
    const [hoverGoal, setHoverGoal] = useState<number | null>(null)
    // How far (px) right of the knob's middle the holding pointer pressed:
    // the goal is that far left of the pointer
    const grabOffset = useRef(0)

    useEffect(() => {
      if (disabled) setHoverGoal(null)
    }, [disabled])

    const range = jointSliderRange({ min, max, linear }, value)
    const unit = jointUnit(linear, angleUnit)
    const format = (v: number) => formatJointValue(v, unit)

    /**
     * The goal at the pointer, `offset` px left of it, and how close to the
     * joint counts as there
     */
    function pointed(
      { clientX, pointerType }: PointerEvent<HTMLElement>,
      offset = 0,
    ) {
      if (!range || !rail.current) return null
      const rect = rail.current.getBoundingClientRect()
      if (rect.width <= 0) return null
      return {
        goal: valueAt((clientX - offset - rect.left) / rect.width, range),
        deadband:
          (deadZonePx(pointerType) / rect.width) * (range.max - range.min),
        knobX: rect.left + fractionOf(value, range) * rect.width,
      }
    }

    function onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!startsPointerHold(event) || disabled || isHolding()) return
      const at = pointed(event)
      if (!at) return
      // Only the knob is held: a press beside it moves nothing
      const offset = event.clientX - at.knobX
      if (Math.abs(offset) > grabRadiusPx(event.pointerType)) return
      grabOffset.current = offset
      // Before the jog starts: the pointer's moves and its release reach the
      // slider wherever they happen, so a release anywhere and a leave end
      // the jog, even if the app fails to start it
      capturePointer(event.currentTarget, event.pointerId)
      // The goal is where the knob is: the joint stays until it is dragged
      begin(value, at.deadband, event.pointerId, event.currentTarget)
    }

    function onPointerMove(event: PointerEvent<HTMLElement>) {
      const at = pointed(event)
      const holds = holdingPointer() === event.pointerId
      // The holding pointer left the slider: as a release. Its capture
      // brings its moves here from anywhere, so the browser sends no leave.
      if (holds && !isPointerWithin(event, LEAVE_MARGIN_PX)) {
        setHoverGoal(null)
        end()
        return
      }
      setHoverGoal(disabled ? null : (at?.goal ?? null))
      if (!holds) return
      if (primaryReleased(event)) {
        end()
        return
      }
      const held = pointed(event, grabOffset.current)
      if (held) moveGoal(held.goal, held.deadband)
    }

    function endPointer(event: PointerEvent<HTMLElement>) {
      if (holdingPointer() === event.pointerId) end()
    }

    // The goal of the held knob, or else the one under the pointer. Only the
    // held knob's shows on the track too.
    const goal = hold?.goal ?? hoverGoal

    const header = (
      <Stack
        direction="row"
        // The rail's row reaches up under it, as in the design
        sx={{ justifyContent: "space-between", gap: 1, mb: "-16px" }}
      >
        <Typography variant="subtitle2" noWrap sx={{ paddingY: "8px" }}>
          {label}
          {name && (
            <Box component="span" sx={{ color: "text.disabled" }}>
              {` - ${name}`}
            </Box>
          )}
        </Typography>
        <Stack
          direction="row"
          sx={{ alignItems: "baseline", gap: "8px", paddingY: "8px" }}
        >
          {/* The goal before the joint's value, which stays where it is */}
          <Typography
            data-testid="joint-slider-goal"
            variant="caption"
            color="text.secondary"
            noWrap
            sx={{ ...BODY3, fontVariantNumeric: "tabular-nums" }}
          >
            {range && goal !== null ? format(goal) : ""}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              fontWeight: 400,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
            }}
          >
            {format(value)}
          </Typography>
        </Stack>
      </Stack>
    )

    if (!range) {
      // Nothing to jog it across: only its value, on a bare rail
      return (
        <Stack data-testid="jogging-joint-slider">
          {header}
          <Box aria-hidden sx={{ position: "relative", height: 44 }}>
            <JointSliderTrack
              at={null}
              goalAt={null}
              held={false}
              zeroAt={null}
              disabled
            />
          </Box>
        </Stack>
      )
    }

    return (
      <Stack data-testid="jogging-joint-slider">
        {header}
        <Stack
          direction="row"
          sx={{ alignItems: "center", opacity: disabled ? 0.5 : 1 }}
        >
          <Limit side="min">{formatJointLimit(range.min, unit)}</Limit>
          <Box
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={name ? `${label} ${name}` : label}
            aria-valuemin={shownJointValue(range.min, unit)}
            aria-valuemax={shownJointValue(range.max, unit)}
            aria-valuenow={shownJointValue(value, unit)}
            aria-valuetext={format(value)}
            aria-disabled={disabled || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerLeave={(event) => {
              setHoverGoal(null)
              // Only a pointer that could not be captured leaves for the browser
              endPointer(event)
            }}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            onLostPointerCapture={endPointer}
            onBlur={end}
            onContextMenu={preventContextMenu}
            sx={{
              position: "relative",
              flex: 1,
              minWidth: 0,
              height: 44,
              borderRadius: 1,
              // Only the knob is held; while it is, it is wherever the pointer is
              cursor: hold && !disabled ? "grabbing" : "default",
              // A press must stay a press: no scrolling or text selection
              touchAction: "none",
              userSelect: "none",
              outline: "none",
              // The focus mark of MUI's slider, as on the velocity's: a ring
              // around the knob. An outline around the slider would cross the
              // joint's name, which the rail's row reaches up under.
              [`&:focus-visible .${KNOB_CLASS}`]: {
                boxShadow: knobHalo(theme),
              },
            }}
          >
            <JointSliderTrack
              railRef={rail}
              at={fractionOf(value, range)}
              goalAt={hold ? fractionOf(hold.goal, range) : null}
              held={hold !== null}
              zeroAt={zeroFraction(range)}
              disabled={disabled}
            />
          </Box>
          <Limit side="max">{formatJointLimit(range.max, unit)}</Limit>
        </Stack>
      </Stack>
    )
  },
)

/** Figma's body3: the caption with less letter spacing */
const BODY3 = { letterSpacing: "0.17px" } as const

/**
 * A limit at its end of the rail, as in the design: the min left of it and
 * the max right of it. As wide as "-360°" at least, so the rails of joints
 * with shorter limits line up; the gap to the rail leaves room for the knob
 * at a limit.
 */
function Limit({ side, children }: { side: "min" | "max"; children: string }) {
  return (
    <Typography
      variant="caption"
      color="text.disabled"
      noWrap
      sx={{
        ...BODY3,
        fontVariantNumeric: "tabular-nums",
        minWidth: "calc(5ch + 8px)",
        boxSizing: "border-box",
        textAlign: side === "min" ? "left" : "right",
        [side === "min" ? "paddingRight" : "paddingLeft"]: "8px",
      }}
    >
      {children}
    </Typography>
  )
}

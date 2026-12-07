import Box from "@mui/material/Box"
import { alpha, type Theme, useTheme } from "@mui/material/styles"
import type { Ref } from "react"

export const THUMB_SIZE = 16
/** The knob, for its slider's focus mark */
export const KNOB_CLASS = "JointSlider-knob"

/**
 * The ring around the knob while it is hovered, held or focused, as MUI's
 * slider has it (the velocity's): white, as the knob
 */
export function knobHalo(theme: Theme) {
  return `0 0 0 8px ${alpha(theme.palette.common.white, 0.16)}`
}
const RAIL_HEIGHT = 4
const ZERO_SIZE = 4

export type JointSliderTrackProps = {
  /** The rail, which the pointer is placed along */
  railRef?: Ref<HTMLDivElement>
  /** Where the joint is along the track, 0 to 1; null to draw no knob */
  at: number | null
  /** Where the goal of the held knob is along the track, 0 to 1; null for none */
  goalAt: number | null
  /** Whether the knob is held */
  held: boolean
  /** Where the joint's zero is along the track, 0 to 1; null for none */
  zeroAt: number | null
  disabled: boolean
}

/**
 * The drawing of a joint slider, as in the design: a grey rail across the
 * limits, a dot at zero, and a hollow white knob at the joint. While the
 * knob is held, the stretch to the goal shows on the rail.
 *
 * Positions change with every frame of motion: they go in `style`, not in
 * `sx`, which would add a CSS rule for each new value and never remove it.
 */
export function JointSliderTrack({
  railRef,
  at,
  goalAt,
  held,
  zeroAt,
  disabled,
}: JointSliderTrackProps) {
  const theme = useTheme()
  const halo = knobHalo(theme)

  return (
    <Box
      ref={railRef}
      sx={{
        position: "absolute",
        left: 0,
        right: 0,
        top: "50%",
        height: RAIL_HEIGHT,
        transform: "translateY(-50%)",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          borderRadius: RAIL_HEIGHT / 2,
          backgroundColor: "text.secondary",
          opacity: 0.38,
        }}
      />
      {at !== null && goalAt !== null && (
        // The stretch the joint travels to the goal
        <Box
          sx={{
            position: "absolute",
            top: 0,
            bottom: 0,
            borderRadius: RAIL_HEIGHT / 2,
            backgroundColor: "text.secondary",
          }}
          style={{
            left: `${Math.min(at, goalAt) * 100}%`,
            width: `${Math.abs(goalAt - at) * 100}%`,
          }}
        />
      )}
      {zeroAt !== null && (
        // The joint's zero
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            top: "50%",
            width: ZERO_SIZE,
            height: ZERO_SIZE,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            backgroundColor: "primary.light",
          }}
          style={{ left: `${zeroAt * 100}%` }}
        />
      )}
      {at !== null && (
        <Box
          className={KNOB_CLASS}
          sx={{
            position: "absolute",
            top: "50%",
            boxSizing: "border-box",
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            border: `3px solid ${theme.palette.common.white}`,
            backgroundColor: "background.paper",
            boxShadow: held ? halo : theme.shadows[2],
            transition: "box-shadow 150ms",
            cursor: disabled ? "default" : held ? "grabbing" : "grab",
            "&:hover": disabled ? {} : { boxShadow: halo },
          }}
          style={{ left: `${at * 100}%` }}
        />
      )}
    </Box>
  )
}

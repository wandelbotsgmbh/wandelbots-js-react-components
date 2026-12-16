import Box from "@mui/material/Box"
import FormHelperText from "@mui/material/FormHelperText"
import InputAdornment from "@mui/material/InputAdornment"
import Slider from "@mui/material/Slider"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { AdornedTextField } from "@wandelbots/mui"
import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { INLINE_CONTROL_WIDTH } from "./PanelSelect"
import type {
  JogMotion,
  RobotControlAngleUnit,
  RobotControlVelocity,
} from "./RobotControlPanel"
import {
  formatVelocity,
  novaVelocity,
  shownVelocity,
  velocityUnit,
} from "./units"
import { parseVelocityText } from "./velocityText"

type VelocityRowProps = {
  motion: JogMotion
  /** How a rotation's velocity shows: in °/s (default) or rad/s */
  angleUnit?: RobotControlAngleUnit
  velocity: RobotControlVelocity
  /** The new velocity, in NOVA's units */
  onChange: (value: number) => void
  disabled: boolean
}

/**
 * The jog velocity: its label and a field to type it into, above a slider.
 * Both show mm/s or °/s, the slider in whole units, or rad/s, the slider in
 * hundredths; the app gets NOVA's units (mm/s, rad/s).
 *
 * The field works as RobotPad's: Enter, or leaving the field, applies what
 * was typed. A text that is no velocity of the range is flagged and never
 * corrected: it stays in the field, with what is wrong with it, until it is
 * fixed, Escape brings the applied velocity back, or the slider is moved.
 */
export function VelocityRow({
  motion,
  angleUnit = "deg",
  velocity,
  onChange,
  disabled,
}: VelocityRowProps) {
  const { t } = useTranslation()
  const labelId = useId()
  const errorId = useId()
  // What is typed and not applied yet. It belongs to the motion it was
  // typed for: the row of Translate is the row of Rotate too, and 200 mm/s
  // is no rotation. Nor are 30 °/s 30 rad/s: it belongs to its unit too.
  const [draft, setDraft] = useState<{
    motion: JogMotion
    angleUnit: RobotControlAngleUnit
    text: string
  } | null>(null)
  // Dropped, not only hidden: back in its unit it would show again, and a
  // blur would apply what was never meant for the current velocity
  const draftIsCurrent =
    draft?.motion === motion && draft.angleUnit === angleUnit
  if (draft && !draftIsCurrent) setDraft(null)
  const draftText = draftIsCurrent ? draft.text : null

  const unit = velocityUnit(motion, angleUnit)
  const value = shownVelocity(motion, velocity.value, angleUnit)
  const min = shownVelocity(motion, velocity.min, angleUnit)
  const max = shownVelocity(motion, velocity.max, angleUnit)
  // The slider's step: a whole mm/s or °/s, a hundredth of a rad/s
  const step = unit === "rad/s" ? 0.01 : 1
  const inSteps = (shown: number, round: (steps: number) => number) =>
    Number((round(shown / step) * step).toFixed(2))
  const typed =
    draftText === null ? null : parseVelocityText(draftText, min, max)
  const error =
    typed === null || typed.kind === "valid"
      ? null
      : typed.kind === "outOfRange"
        ? t("RobotControl.Velocity.OutOfRange.lb", {
            min: formatVelocity(motion, min, angleUnit),
            max: formatVelocity(motion, max, angleUnit),
            // React escapes the text; i18next's escaping on top of it would
            // show the "/" of "mm/s" as "&#x2F;"
            interpolation: { escapeValue: false },
          })
        : t("RobotControl.Velocity.NotANumber.lb")

  /**
   * Reports a shown velocity in NOVA's units. Never one beyond the app's
   * limits: a limit in °/s can be a hair beyond itself in rad/s.
   */
  function apply(shown: number) {
    onChange(
      Math.min(
        velocity.max,
        Math.max(velocity.min, novaVelocity(motion, shown, angleUnit)),
      ),
    )
    setDraft(null)
  }

  function applyTyped() {
    if (typed?.kind === "valid") apply(typed.value)
  }

  return (
    <Stack gap="4px">
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}
      >
        <Typography id={labelId} variant="body2" color="text.secondary">
          {t("RobotControl.Velocity.lb")}
        </Typography>
        {/* As high and as wide as the step size select above it */}
        <Box>
          <AdornedTextField
            adornedSize="small"
            fullWidth={false}
            value={draftText ?? String(value)}
            error={error !== null}
            disabled={disabled}
            autoComplete="off"
            onChange={(event) =>
              setDraft({ motion, angleUnit, text: event.target.value })
            }
            // All of it selected: typing replaces the velocity
            onFocus={(event) => event.target.select()}
            onBlur={applyTyped}
            onKeyDown={(event) => {
              if (event.key === "Enter") applyTyped()
              else if (event.key === "Escape") setDraft(null)
            }}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment
                    style={{ padding: 0, marginLeft: "6px" }}
                    position="end"
                  >
                    {unit}
                  </InputAdornment>
                ),
              },
              htmlInput: {
                inputMode: "decimal",
                "aria-labelledby": labelId,
                "aria-describedby": error === null ? undefined : errorId,
              },
            }}
            sx={{
              "& .MuiInputBase-root": {
                width: INLINE_CONTROL_WIDTH,
                // As far from the edge as the select's text
                paddingRight: "12px",
              },
              "& input": {
                // 36 px with the 20 px of the text. The input takes the
                // width that the unit leaves: room for three digits (the
                // panel's top velocities are 250 mm/s and 60°/s), or for
                // "0.52" in rad/s.
                height: "20px",
                padding: "8px 0 8px 12px !important",
                textAlign: "right",
                fontVariantNumeric: "tabular-nums",
              },
            }}
          />
        </Box>
      </Stack>
      {error !== null && (
        // Not the field's own helper text: that is as narrow as the field
        <FormHelperText
          error
          id={errorId}
          sx={{ margin: 0, textAlign: "right" }}
        >
          {error}
        </FormHelperText>
      )}
      <Slider
        aria-labelledby={labelId}
        size="small"
        value={inSteps(value, Math.round)}
        // Inside the range, never a step beyond it. The tolerance keeps
        // 0.29 / 0.01 = 28.999999999999996 at 29 steps.
        min={inSteps(min, (steps) => Math.ceil(steps - 1e-9))}
        max={inSteps(max, (steps) => Math.floor(steps + 1e-9))}
        step={step}
        disabled={disabled}
        onChange={(_event, next) => {
          if (typeof next === "number") apply(next)
        }}
        sx={(theme) => ({
          // As in the design: a 4 px rail (the small slider's is 2 px), and
          // the hollow knob of the joint sliders in the primary color: the
          // velocity is purple, the joints are grey
          height: 4,
          "& .MuiSlider-rail": { opacity: 0.38 },
          "& .MuiSlider-thumb": {
            width: 16,
            height: 16,
            border: `3px solid ${theme.palette.primary.main}`,
            backgroundColor: theme.palette.background.paper,
          },
        })}
      />
    </Stack>
  )
}

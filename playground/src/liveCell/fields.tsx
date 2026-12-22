import InputAdornment from "@mui/material/InputAdornment"
import Stack from "@mui/material/Stack"
import { AdornedTextField } from "@wandelbots/mui"
import { useEffect, useState } from "react"

/** Three number fields for a position: X, Y and Z in mm */
export function PositionFields({
  label,
  position,
  onChange,
}: {
  label: string
  position: number[]
  onChange: (position: number[]) => void
}) {
  return (
    <Stack direction="row" gap={1}>
      {(["X", "Y", "Z"] as const).map((axis, index) => (
        <NumberField
          key={axis}
          label={axis}
          ariaLabel={`${label} ${axis}`}
          unit="mm"
          value={position[index] ?? 0}
          onChange={(value) =>
            onChange(
              [0, 1, 2].map((i) => (i === index ? value : (position[i] ?? 0))),
            )
          }
        />
      ))}
    </Stack>
  )
}

/** A number field that keeps what is typed until it is a number */
export function NumberField({
  label,
  ariaLabel,
  unit,
  value,
  onChange,
}: {
  label: string
  ariaLabel?: string
  unit: string
  value: number
  onChange: (value: number) => void
}) {
  const shown = String(Math.round(value * 10) / 10)
  const [draft, setDraft] = useState(shown)
  // A drag of the target changes the value from outside
  useEffect(() => setDraft(shown), [shown])

  return (
    <AdornedTextField
      adornedSize="small"
      label={label}
      value={draft}
      slotProps={{
        input: {
          endAdornment: <InputAdornment position="end">{unit}</InputAdornment>,
        },
        htmlInput: { inputMode: "decimal", "aria-label": ariaLabel ?? label },
      }}
      onChange={(event) => {
        setDraft(event.target.value)
        const parsed = Number.parseFloat(event.target.value)
        if (Number.isFinite(parsed)) onChange(parsed)
      }}
      fullWidth
    />
  )
}

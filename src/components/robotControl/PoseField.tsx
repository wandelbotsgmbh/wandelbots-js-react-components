import { AdornedTextField } from "@wandelbots/mui"

type PoseFieldProps = {
  /** What the field holds, e.g. the coordinates of a pose and their units */
  label: string
  /** The text shown, as typed */
  text: string
  onChange: (text: string) => void
  /** Enter: plan the text now, without waiting for the pause */
  onEnter: () => void
  error: string | null
  /** No typing */
  disabled: boolean
}

/**
 * The coordinates field of the Move to tab: a plain input. The tab plans
 * what is typed once typing pauses, or at once on Enter.
 */
export function PoseField({
  label,
  text,
  onChange,
  onEnter,
  error,
  disabled,
}: PoseFieldProps) {
  return (
    <AdornedTextField
      label={label}
      value={text}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onEnter()
      }}
      error={!!error}
      helperText={error ?? undefined}
      fullWidth
      autoComplete="off"
      slotProps={{
        htmlInput: { readOnly: disabled, spellCheck: false },
      }}
      sx={{ "& input": { fontVariantNumeric: "tabular-nums" } }}
    />
  )
}

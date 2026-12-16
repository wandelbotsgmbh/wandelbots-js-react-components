import MenuItem from "@mui/material/MenuItem"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { AdornedSelect } from "@wandelbots/mui"
import { useId } from "react"
import type { RobotControlOption } from "./robotControlTypes"

type SelectProps = {
  label: string
  options: RobotControlOption[]
  value: string
  onChange: (id: string) => void
  disabled: boolean
}

/** The label of the chosen option: the select would show its id */
function labelOf(options: RobotControlOption[], id: unknown): string {
  return options.find((option) => option.id === id)?.label ?? String(id)
}

function menuItems(options: RobotControlOption[]) {
  return options.map((option) => (
    <MenuItem key={option.id} value={option.id}>
      {option.label}
    </MenuItem>
  ))
}

/** A select of the panel with its label inside, e.g. the TCP */
export function PanelSelect({
  label,
  options,
  value,
  onChange,
  disabled,
}: SelectProps) {
  // AdornedSelect would make the label's id from its text: the same for the
  // TCP select of two panels on one page
  const labelId = useId()

  return (
    <AdornedSelect
      label={label}
      labelId={labelId}
      value={value}
      disabled={disabled}
      renderValue={(id) => labelOf(options, id)}
      onChange={(event) => onChange(String(event.target.value))}
    >
      {menuItems(options)}
    </AdornedSelect>
  )
}

/**
 * The width of the controls with their label to the left of them: the step
 * size and the velocity below it are one column, on every tab and in every
 * unit
 */
export const INLINE_CONTROL_WIDTH = "104px"

/** A select with its label to the left of it, e.g. the step size */
export function InlineSelect({
  label,
  options,
  value,
  onChange,
  disabled,
}: SelectProps) {
  const labelId = useId()
  // Wider than the other inline controls only for an option that needs it
  // (1ch is a digit's width): as wide as the longest, so that the select
  // keeps its width when another one is chosen
  const longest = Math.max(0, ...options.map((option) => option.label.length))

  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}
    >
      <Typography id={labelId} variant="body2" color="text.secondary">
        {label}
      </Typography>
      {/* As compact as the velocity field of the panel: its text, and its
          36 px, which take 7 px above and below the text inside the select's
          1 px border. 32 px on the right are the arrow's, as in MUI's select:
          AdornedSelect's padding takes them away, and in a select as narrow
          as its text the arrow would lie on the text. */}
      <AdornedSelect
        labelId={labelId}
        adornedSize="small"
        fullWidth={false}
        value={value}
        disabled={disabled}
        renderValue={(id) => labelOf(options, id)}
        onChange={(event) => onChange(String(event.target.value))}
        sx={{
          minWidth: INLINE_CONTROL_WIDTH,
          fontSize: "14px",
          lineHeight: "20px",
          "& .MuiSelect-select.MuiSelect-select": {
            paddingY: "7px",
            paddingLeft: "12px",
            paddingRight: "32px",
            minHeight: "20px",
            minWidth: `${longest}ch`,
          },
        }}
      >
        {menuItems(options)}
      </AdornedSelect>
    </Stack>
  )
}

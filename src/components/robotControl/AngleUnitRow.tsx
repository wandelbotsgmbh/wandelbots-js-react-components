import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { FilterChip } from "@wandelbots/mui"
import { useId } from "react"
import { useTranslation } from "react-i18next"
import type { RobotControlAngleUnit } from "./robotControlTypes"

/** The units in their order, each with the key of its name */
const UNITS = [
  ["deg", "CurrentPose.AngleUnit.Degrees.lb"],
  ["rad", "CurrentPose.AngleUnit.Radians.lb"],
] as const satisfies [RobotControlAngleUnit, string][]

/**
 * "Angles in Degrees | Radians": the unit the Joint tab shows revolute
 * joints and their velocity in, as chips of the design system. The chosen
 * chip stays chosen when it is clicked again: one of the two is always
 * chosen.
 */
export function AngleUnitRow({
  angleUnit,
  onChange,
  disabled,
}: {
  angleUnit: RobotControlAngleUnit
  onChange: (unit: RobotControlAngleUnit) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const labelId = useId()

  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}
    >
      <Typography id={labelId} variant="body2" color="text.secondary">
        {t("RobotControl.AngleUnit.lb")}
      </Typography>
      <Stack
        role="group"
        aria-labelledby={labelId}
        direction="row"
        sx={{ gap: "8px" }}
      >
        {UNITS.map(([unit, name]) => (
          <FilterChip
            key={unit}
            selected={unit === angleUnit}
            onSelectedChange={(selected) => {
              if (selected) onChange(unit)
            }}
            disabled={disabled}
          >
            {t(name)}
          </FilterChip>
        ))}
      </Stack>
    </Stack>
  )
}

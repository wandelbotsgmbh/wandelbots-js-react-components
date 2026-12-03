import Box from "@mui/material/Box"
import MenuItem from "@mui/material/MenuItem"
import { AdornedSelect } from "@wandelbots/mui"
import { memo, useRef, useState } from "react"
import type {
  RobotControlOption,
  RobotControlSelect,
} from "./robotControlTypes"

/** The same options: the same ids and labels in the same order */
function sameOptions(a: RobotControlOption[], b: RobotControlOption[]) {
  return (
    a.length === b.length &&
    a.every(
      (option, i) => option.id === b[i]?.id && option.label === b[i]?.label,
    )
  )
}

type SmallSelectProps = RobotControlSelect & {
  /** The id of the element that names the select */
  labelId: string
  width: string
  /** The space above and below the value: 5 px, 36 px high, by default */
  paddingY?: string
}

/**
 * The select of Figma's bars (CurrentPoseBar, RobotHeader): 36 px high, its
 * value as input/value (14 px), smaller than the design system's small
 * select (41 px). It renders again only for other options or another value:
 * an open menu measures its place on every render, and an app may render on
 * every update of the robot.
 */
export const SmallSelect = memo(
  function SmallSelect({
    labelId,
    width,
    paddingY = "5px",
    options,
    value,
    onChange,
  }: SmallSelectProps) {
    const select = useRef<HTMLDivElement>(null)
    // The menu opens toward the room the window has: above a select in its
    // lower half, as in a bar along the window's bottom. MUI opens it below,
    // and pushes it up over the select where there is no room below.
    const [above, setAbove] = useState(false)

    return (
      <Box ref={select} sx={{ width, flexShrink: 0 }}>
        <AdornedSelect
          labelId={labelId}
          adornedSize="small"
          onOpen={() => {
            const rect = select.current?.getBoundingClientRect()
            if (rect) {
              setAbove(rect.top + rect.height / 2 > window.innerHeight / 2)
            }
          }}
          MenuProps={{
            anchorOrigin: {
              vertical: above ? "top" : "bottom",
              horizontal: "center",
            },
            transformOrigin: {
              vertical: above ? "bottom" : "top",
              horizontal: "center",
            },
          }}
          sx={{
            // Two classes: the small select sets its padding with two too
            "& .MuiInputBase-input.MuiSelect-select": {
              // 36 px with 5 px and the 1 px border of the select
              paddingY,
              fontSize: "14px",
              lineHeight: "24px",
              letterSpacing: "0.15px",
              minHeight: "24px",
            },
          }}
          value={value}
          renderValue={(id) =>
            options.find((option) => option.id === id)?.label ?? String(id)
          }
          onChange={(event) => onChange(String(event.target.value))}
        >
          {options.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              {option.label}
            </MenuItem>
          ))}
        </AdornedSelect>
      </Box>
    )
  },
  (a, b) =>
    a.labelId === b.labelId &&
    a.width === b.width &&
    a.paddingY === b.paddingY &&
    a.value === b.value &&
    a.onChange === b.onChange &&
    sameOptions(a.options, b.options),
)

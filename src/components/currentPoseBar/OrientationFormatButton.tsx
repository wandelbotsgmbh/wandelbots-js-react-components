import IconButton from "@mui/material/IconButton"
import Tooltip from "@mui/material/Tooltip"
import { Settings } from "@wandelbots/icons/Settings"
import { type RefObject, useCallback, useRef, useState } from "react"
import type { OrientationFormat } from "./orientationFormat"
import { OrientationFormatPopover } from "./OrientationFormatPopover"

type OrientationFormatButtonProps = {
  /** What a screen reader calls the button */
  label: string
  /** Shows the label on hover too */
  tooltip?: boolean
  /** Orientation format opens above this, e.g. the bar; else above the button */
  above?: RefObject<HTMLElement | null>
  format: OrientationFormat
  onChange: (format: OrientationFormat) => void
  disabled?: boolean
}

/** The gear that opens Orientation format: of the pose bar and of Move to */
export function OrientationFormatButton({
  label,
  tooltip = false,
  above,
  format,
  onChange,
  disabled = false,
}: OrientationFormatButtonProps) {
  // What Orientation format opens above while it is open, and how far from
  // its left the button is
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [left, setLeft] = useState(0)
  // Off, it closes, and does not open by itself once it is on again
  if (disabled && anchor) setAnchor(null)

  // The app's latest function, called through one that stays the same: the
  // popover renders again only for what it shows
  const latestOnChange = useRef(onChange)
  latestOnChange.current = onChange
  const change = useCallback(
    (next: OrientationFormat) => latestOnChange.current(next),
    [],
  )
  const close = useCallback(() => setAnchor(null), [])

  return (
    <>
      {/* No title while it is off: a disabled button brings no tooltip */}
      <Tooltip title={tooltip && !disabled ? label : ""} placement="top">
        <IconButton
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={anchor !== null}
          disabled={disabled}
          onClick={(event) => {
            const button = event.currentTarget
            const opensAbove = above?.current ?? button
            setLeft(
              button.getBoundingClientRect().left -
                opensAbove.getBoundingClientRect().left,
            )
            setAnchor(opensAbove)
          }}
          // The 24 px icon of Figma, with a larger area to click
          sx={{ padding: "3px", margin: "-3px", color: "text.secondary" }}
        >
          <Settings />
        </IconButton>
      </Tooltip>
      <OrientationFormatPopover
        anchor={anchor}
        left={left}
        // Off the button, so that it hides nothing in the button's row
        gap={above ? 0 : 8}
        open={anchor !== null}
        onClose={close}
        format={format}
        onChange={change}
      />
    </>
  )
}

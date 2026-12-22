import Button, { buttonClasses } from "@mui/material/Button"
import Stack from "@mui/material/Stack"
import { ZeroGravityActionActive } from "@wandelbots/design-tokens"
import { Rotation } from "@wandelbots/icons/Rotation"
import { externalizeComponent } from "../../externalizeComponent"
import {
  JOG_AXES,
  JOG_DIRECTIONS,
  type JogHandle,
  jogHandleName,
} from "./jogHandle"
import { jogButtonColors } from "./jogButtonColors"
import { type JogControlsProps, useJogControls } from "./useJogControls"

/**
 * Props of {@link JoggingButtons}: the same as those of JoggingGizmo, less
 * what only a 3D drawing needs
 */
export type JoggingButtonsProps = JogControlsProps

/**
 * The way a rotate button turns, by the right-hand rule: with the axis
 * pointing at the viewer, plus is counterclockwise. The icon is clockwise, so
 * plus mirrors it.
 */
function turnIcon(handle: JogHandle) {
  return (
    <Rotation
      style={handle.direction === "+" ? { transform: "scaleX(-1)" } : undefined}
    />
  )
}

/**
 * Jogging by buttons: a row per axis with a minus and a plus button, held to
 * jog. `motion` picks whether they move the robot along the axes (X-, X+) or
 * turn it about them (RX-, RX+). The jog stops when the pointer is let go
 * or leaves the button. Only a pointer holds a button: the keyboard reaches
 * it, but does not jog.
 *
 * Unlike JoggingGizmo, the buttons do not turn with the 3D view: X+ is X+ of
 * the jog frame, wherever the camera looks from. They take the same props as
 * the gizmo, so an app wires both the same way.
 */
export const JoggingButtons = externalizeComponent(
  (props: JoggingButtonsProps) => {
    const { motion = "translate", disabled = false } = props
    const { handlersFor, label, isPressed } = useJogControls(props)

    return (
      <Stack
        data-testid="jogging-buttons"
        sx={{ gap: "16px", width: 280, maxWidth: "100%" }}
      >
        {JOG_AXES.map((axis) => (
          <Stack
            key={axis}
            direction="row"
            sx={{ alignItems: "center", gap: "16px" }}
          >
            {JOG_DIRECTIONS.map((direction) => {
              const handle = { axis, direction }
              const colors = jogButtonColors[axis]
              return (
                <Button
                  key={direction}
                  variant="contained"
                  size="large"
                  disabled={disabled}
                  aria-label={label(handle)}
                  aria-pressed={isPressed(handle)}
                  startIcon={motion === "rotate" ? turnIcon(handle) : undefined}
                  {...handlersFor(handle)}
                  sx={(theme) => ({
                    flex: 1,
                    // A finger needs 44 px; a large button is 42 px tall
                    "@media (pointer: coarse)": { minHeight: 44 },
                    // A held button must not scroll the page or select text
                    touchAction: "none",
                    userSelect: "none",
                    fontWeight: "fontWeightBold",
                    letterSpacing: "0.46px",
                    // The colors of the axis. A contained button takes its
                    // fill from this variable.
                    "--variant-containedBg": colors.main,
                    borderColor: colors.border,
                    "@media (hover: hover)": {
                      "&:hover": { "--variant-containedBg": colors.hover },
                    },
                    // Disabled, in the colors of the axis, dimmed, not in the
                    // gray of a disabled button
                    [`&.${buttonClasses.disabled}`]: {
                      backgroundColor: colors.main,
                      color: "var(--variant-containedColor)",
                      opacity: theme.palette.action.disabledOpacity,
                    },
                    // Held, also while hovered and while disabled: an app
                    // disables the buttons while a step runs, and shows that
                    // step with activeHandle, not dimmed
                    [`&[aria-pressed="true"], &[aria-pressed="true"].${buttonClasses.disabled}`]:
                      { backgroundColor: colors.pressed, opacity: 1 },
                    // The turn icon as the design has it: 24 px, right at the
                    // label and fainter than it
                    "& svg": { width: 24, height: 24 },
                    [`& .${buttonClasses.startIcon}`]: {
                      margin: 0,
                      color: ZeroGravityActionActive,
                    },
                  })}
                >
                  {jogHandleName(handle, motion).toUpperCase()}
                </Button>
              )
            })}
          </Stack>
        ))}
      </Stack>
    )
  },
)

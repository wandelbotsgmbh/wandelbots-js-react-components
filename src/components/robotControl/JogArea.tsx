import Box from "@mui/material/Box"
import IconButton from "@mui/material/IconButton"
import Stack from "@mui/material/Stack"
import Tooltip from "@mui/material/Tooltip"
import Typography from "@mui/material/Typography"
import { Jog } from "@wandelbots/icons/Jog"
import { ViewModuleFilled } from "@wandelbots/icons/ViewModuleFilled"
import { type ReactNode, type RefObject, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Quaternion } from "three"
import { JoggingGizmo } from "../jogging/gizmo/JoggingGizmo"
import { JoggingButtons } from "../jogging/JoggingButtons"
import type { JogControlsProps } from "../jogging/useJogControls"
import { isWebGLAvailable } from "../utils/webglSupport"
import type { JogMode } from "./JogModeToggle"

/** Which jog controls the jog area shows */
export type JogView = "gizmo" | "buttons"

/** The switch between gizmo and buttons, in the top right corner */
const SWITCH_SIZE = 36
/** The least room between the switch and the jog buttons */
const SWITCH_GAP = 12

type JogAreaProps = {
  view: JogView
  onViewChange: (view: JogView) => void
  mode: JogMode
  /** The props of the gizmo or the buttons, whichever is shown */
  controls: JogControlsProps
  /** Why jogging is off: shown in place of the hint of how to jog */
  disabledReason?: ReactNode
  /**
   * Without it, there is no gizmo: the buttons, and no switch. Nor is there
   * one when the browser cannot draw it (no WebGL).
   */
  gizmoOrientation?: RefObject<Quaternion | null>
  gizmoFrameQuaternion?: Quaternion | (() => Quaternion)
}

/**
 * Where the jog controls go: the gizmo or the buttons, a switch between the
 * two in the corner, and a hint saying how to jog with what is shown, or
 * why jogging is off
 */
export function JogArea({
  view,
  onViewChange,
  mode,
  controls,
  disabledReason,
  gizmoOrientation,
  gizmoFrameQuaternion,
}: JogAreaProps) {
  const { t } = useTranslation()
  // Checked here too, so that the gizmo's message does not show first; the
  // gizmo also says when its renderer cannot be made
  const [canDrawGizmo, setCanDrawGizmo] = useState(isWebGLAvailable)
  const hasGizmo = gizmoOrientation !== undefined && canDrawGizmo
  const showsGizmo = view === "gizmo" && hasGizmo

  const hint = showsGizmo
    ? mode === "increment"
      ? t("RobotControl.JogArea.Hint.ClickHandle.lb")
      : t("RobotControl.JogArea.Hint.HoldHandle.lb")
    : mode === "increment"
      ? t("RobotControl.JogArea.Hint.ClickButton.lb")
      : t("RobotControl.JogArea.Hint.HoldButton.lb")
  const switchLabel = showsGizmo
    ? t("RobotControl.JogArea.ShowButtons.bt")
    : t("RobotControl.JogArea.ShowGizmo.bt")

  return (
    <Stack
      data-testid="jog-area"
      sx={{
        position: "relative",
        alignItems: "center",
        // The gizmo's square keeps room around the drawing for its labels,
        // whichever way it turns: under it, the hint needs no more
        gap: showsGizmo ? 0 : "16px",
      }}
    >
      {hasGizmo && (
        <Tooltip title={switchLabel} placement="left">
          <IconButton
            aria-label={switchLabel}
            onClick={() => onViewChange(showsGizmo ? "buttons" : "gizmo")}
            size="small"
            sx={(theme) => ({
              position: "absolute",
              top: 0,
              right: 0,
              zIndex: 1,
              width: SWITCH_SIZE,
              height: SWITCH_SIZE,
              borderRadius: "8px",
              border: `1px solid ${theme.palette.divider}`,
              background: theme.palette.backgroundPaperElevation?.[11],
            })}
          >
            {showsGizmo ? <ViewModuleFilled /> : <Jog />}
          </IconButton>
        </Tooltip>
      )}

      {showsGizmo ? (
        // The gizmo fills this box
        <Box sx={{ width: 220, height: 220 }}>
          <JoggingGizmo
            {...controls}
            orientation={gizmoOrientation}
            frameQuaternion={gizmoFrameQuaternion}
            onWebGLUnavailable={() => setCanDrawGizmo(false)}
          />
        </Box>
      ) : (
        // With the switch, the buttons leave it its column on the right, and
        // as much on the left, so that they stay in the middle
        <Box
          sx={{
            alignSelf: "stretch",
            display: "flex",
            justifyContent: "center",
            paddingInline: hasGizmo ? `${SWITCH_SIZE + SWITCH_GAP}px` : 0,
          }}
        >
          <JoggingButtons {...controls} />
        </Box>
      )}

      {disabledReason ?? (
        <Typography variant="body2" color="text.secondary" textAlign="center">
          {hint}
        </Typography>
      )}
    </Stack>
  )
}

import { useTheme } from "@mui/material/styles"
import type { PopoverOrigin } from "@mui/material/Popover"
import type { OperationMode } from "@wandelbots/nova-js/v2"
import { observer } from "mobx-react-lite"
import { useId } from "react"
import { Trans, useTranslation } from "react-i18next"
import OperationModeAutomaticIcon from "../../../SafetyBar/icons/operation-mode-automatic.svg"
import OperationModeErrorIcon from "../../../SafetyBar/icons/operation-mode-error.svg"
import OperationModeManualIcon from "../../../SafetyBar/icons/operation-mode-manual.svg"
import { RobotIndicator } from "./RobotIndicator"

interface RobotOperationModeIndicatorProps {
  operationMode: OperationMode
  anchorOrigin?: PopoverOrigin
  transformOrigin?: PopoverOrigin
  compact: boolean
}

export const RobotOperationModeIndicator = observer(
  ({
    operationMode,
    anchorOrigin,
    transformOrigin,
    compact,
  }: RobotOperationModeIndicatorProps) => {
    const { t } = useTranslation()
    const theme = useTheme()
    const componentId = useId()
    /** The indicator's name: what it shows, and the mode it shows */
    const named = (mode: string) =>
      `${t("SafetyBar.OperationMode.ti")}: ${mode}`

    switch (operationMode) {
      case "OPERATION_MODE_AUTO":
        return (
          <RobotIndicator
            id={`operation-mode-auto-${componentId}`}
            testId="operation-mode-indicator"
            accessibleName={named(t("SafetyBar.OperationMode.Automatic.ti"))}
            icon={OperationModeAutomaticIcon}
            title={t("SafetyBar.OperationMode.ti")}
            name={t("SafetyBar.OperationMode.Automatic.ti")}
            label={compact ? null : t("SafetyBar.OperationMode.Automatic.ti")}
            color={theme.palette.text.secondary}
            explanation={
              <Trans i18nKey="SafetyBar.OperationMode.Auto.Explanation.lb">
                The robot controller is in automatic operation mode. Automated
                movement without manual confirmation is possible in this mode.
              </Trans>
            }
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )
      case "OPERATION_MODE_MANUAL":
      case "OPERATION_MODE_MANUAL_T1":
      case "OPERATION_MODE_MANUAL_T2": {
        return (
          <RobotIndicator
            id={`operation-mode-manual-${componentId}`}
            testId="operation-mode-indicator"
            accessibleName={named(t("SafetyBar.OperationMode.Manual.lb"))}
            icon={OperationModeManualIcon}
            color={theme.palette.warning.main}
            title={t("SafetyBar.OperationMode.ti")}
            name={t("SafetyBar.OperationMode.Manual.lb")}
            label={compact ? null : t("SafetyBar.OperationMode.Manual.lb")}
            explanation={
              <Trans i18nKey="SafetyBar.OperationMode.Manual.Explanation.lb">
                The robot controller is in manual operation mode. On a physical
                robot, this generally indicates that an enabling switch must be
                held for the robot to move successfully.
              </Trans>
            }
            literalValue={operationMode}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )
      }
      default:
        return (
          <RobotIndicator
            id={`operation-mode-error-${componentId}`}
            testId="operation-mode-indicator"
            accessibleName={named(t("SafetyBar.OperationMode.Error.lb"))}
            icon={OperationModeErrorIcon}
            color={theme.palette.warning.main}
            title={t("SafetyBar.OperationMode.ti")}
            name={t("SafetyBar.OperationMode.Error.lb")}
            label={compact ? null : t("SafetyBar.OperationMode.Error.lb")}
            explanation={
              <Trans i18nKey="SafetyBar.OperationMode.Error.Explanation.lb">
                The robot controller has entered an unexpected operation mode.
                Motion group movement may not be possible.
              </Trans>
            }
            literalValue={operationMode}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )
    }
  },
)

export default RobotOperationModeIndicator

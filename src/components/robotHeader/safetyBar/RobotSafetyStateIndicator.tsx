import type { PopoverOrigin } from "@mui/material/Popover"
import { useTheme } from "@mui/material/styles"
import type { SafetyStateType } from "@wandelbots/nova-js/v2"
import { observer } from "mobx-react-lite"
import { useId } from "react"
import { Trans, useTranslation } from "react-i18next"
import SafetyStateErrorIcon from "../../../SafetyBar/icons/safety-state-error.svg"
import SafetyStateEstopIcon from "../../../SafetyBar/icons/safety-state-estop.svg"
import SafetyStateManualActionRequiredIcon from "../../../SafetyBar/icons/safety-state-manual-action-required.svg"
import SafetyStateNormalIcon from "../../../SafetyBar/icons/safety-state-normal.svg"
import SafetyStateStopIcon from "../../../SafetyBar/icons/safety-state-stop.svg"
import { RobotIndicator } from "./RobotIndicator"

interface RobotSafetyStateIndicatorProps {
  safetyState: SafetyStateType
  anchorOrigin?: PopoverOrigin
  transformOrigin?: PopoverOrigin
  compact: boolean
}

export const RobotSafetyStateIndicator = observer(
  ({
    safetyState,
    anchorOrigin,
    transformOrigin,
    compact,
  }: RobotSafetyStateIndicatorProps) => {
    const { t } = useTranslation()
    const theme = useTheme()
    const componentId = useId()
    /** The indicator's name: what it shows, and the state it shows */
    const named = (state: string) =>
      `${t("SafetyBar.SafetyState.ti")}: ${state}`

    switch (safetyState) {
      // Normal state, robot can move
      case "SAFETY_STATE_NORMAL":
        return (
          <RobotIndicator
            id={`safety-state-normal-${componentId}`}
            testId="safety-state-indicator"
            accessibleName={named(t("SafetyBar.SafetyState.Normal.lb"))}
            title={t("SafetyBar.SafetyState.ti")}
            name={t("SafetyBar.SafetyState.Normal.lb")}
            label={compact ? null : t("SafetyBar.SafetyState.Normal.lb")}
            icon={SafetyStateNormalIcon}
            color={theme.palette.text.secondary}
            explanation={
              <Trans i18nKey="SafetyBar.SafetyState.Normal.Explanation.lb">
                The robot controller is in a normal safety state. Movement is
                not prevented by this state.
              </Trans>
            }
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )

      // Estop
      case "SAFETY_STATE_DEVICE_EMERGENCY_STOP":
      case "SAFETY_STATE_ROBOT_EMERGENCY_STOP":
        return (
          <RobotIndicator
            id={`safety-state-estop-${componentId}`}
            testId="safety-state-indicator"
            accessibleName={named(t("SafetyBar.SafetyState.Estop.lb"))}
            title={t("SafetyBar.SafetyState.ti")}
            name={t("SafetyBar.SafetyState.Estop.lb")}
            label={compact ? null : t("SafetyBar.SafetyState.Estop.lb")}
            icon={SafetyStateEstopIcon}
            color={theme.palette.error.main}
            explanation={
              <Trans i18nKey="SafetyBar.StopState.Estop.Explanation.lb">
                An emergency stop of the robot controller has been triggered.
                Movement of the robot is no longer possible until the estop is
                released.
              </Trans>
            }
            literalValue={safetyState}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )

      // General stop
      case "SAFETY_STATE_STOP_0":
      case "SAFETY_STATE_STOP_1":
      case "SAFETY_STATE_STOP_2":
      case "SAFETY_STATE_PROTECTIVE_STOP":
      case "SAFETY_STATE_STOP":
        return (
          <RobotIndicator
            id={`safety-state-stop-${componentId}`}
            testId="safety-state-indicator"
            accessibleName={named(t("SafetyBar.SafetyState.Stop.lb"))}
            icon={SafetyStateStopIcon}
            title={t("SafetyBar.SafetyState.ti")}
            name={t("SafetyBar.SafetyState.Stop.lb")}
            label={compact ? null : t("SafetyBar.SafetyState.Stop.lb")}
            color={theme.palette.warning.main}
            explanation={
              <Trans i18nKey="SafetyBar.SafetyState.Stop.Explanation.lb">
                The robot controller has entered a stop state. Movement is no
                longer possible until the stop state is resolved.
              </Trans>
            }
            literalValue={safetyState}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )

      // Manual action required
      case "SAFETY_STATE_REDUCED":
      case "SAFETY_STATE_MASTERING":
      case "SAFETY_STATE_CONFIRM_SAFETY":
      case "SAFETY_STATE_OPERATOR_SAFETY":
      case "SAFETY_STATE_RECOVERY":
      case "SAFETY_STATE_VIOLATION":
        return (
          <RobotIndicator
            id={`safety-state-manual-action-required-${componentId}`}
            testId="safety-state-indicator"
            accessibleName={named(
              t("SafetyBar.SafetyState.ManualActionRequired.lb"),
            )}
            icon={SafetyStateManualActionRequiredIcon}
            color={theme.palette.warning.main}
            title={t("SafetyBar.SafetyState.ti")}
            name={t("SafetyBar.SafetyState.ManualActionRequired.lb")}
            label={
              compact
                ? null
                : t("SafetyBar.SafetyState.ManualActionRequired.lb")
            }
            explanation={
              <Trans i18nKey="SafetyBar.SafetyState.ManualActionRequired.Explanation.lb">
                The robot controller has entered a safety state requiring manual
                action to resolve.
              </Trans>
            }
            literalValue={safetyState}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )

      // Error
      case "SAFETY_STATE_UNKNOWN":
      case "SAFETY_STATE_FAULT":
        return (
          <RobotIndicator
            id={`safety-state-error-${componentId}`}
            testId="safety-state-indicator"
            accessibleName={named(t("SafetyBar.SafetyState.Error.lb"))}
            icon={SafetyStateErrorIcon}
            color={theme.palette.error.main}
            title={t("SafetyBar.SafetyState.ti")}
            name={t("SafetyBar.SafetyState.Error.lb")}
            label={compact ? null : t("SafetyBar.SafetyState.Error.lb")}
            explanation={
              <Trans i18nKey="SafetyBar.SafetyState.Error.Explanation.lb">
                The robot controller has entered an unexpected safety state.
              </Trans>
            }
            literalValue={safetyState}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
          />
        )
      default:
        // Not assertUnreachable of errorHandling.ts, which loads three.js
        throw new Error(`Unknown safety state ${safetyState satisfies never}`)
    }
  },
)

export default RobotSafetyStateIndicator

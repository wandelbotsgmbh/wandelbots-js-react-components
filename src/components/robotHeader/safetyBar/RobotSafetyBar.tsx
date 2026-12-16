import type { SafetyBarProps } from "../../../SafetyBar/SafetyBar"
import Divider from "@mui/material/Divider"
import Stack from "@mui/material/Stack"
import { observer } from "mobx-react-lite"
import { externalizeComponent } from "../../../externalizeComponent"
import type { RobotSession } from "../../../lib/robotSession/RobotSession"
import { RobotControllerTypeIndicator } from "./RobotControllerTypeIndicator"
import { RobotOperationModeIndicator } from "./RobotOperationModeIndicator"
import { RobotSafetyStateIndicator } from "./RobotSafetyStateIndicator"
import { robotSafetyOf } from "./robotSafetyOf"

/**
 * The robot of {@link RobotSafetyBar}: a session, or the app's own values.
 * Values given with a session replace the session's.
 */
export type RobotSafetyBarProps = Partial<SafetyBarProps> & {
  /** Without a robot, e.g. while none is loaded, the bar shows nothing */
  session?: RobotSession | null
}

/**
 * The robot's safety state, operation mode and controller type, as the
 * `RobotHeader` shows them. Given a robot session, it follows the robot, e.g.
 * an emergency stop as soon as NOVA reports it:
 * `<RobotSafetyBar session={session} />`. It names its icons for screen
 * readers and tests, and loads no three.js; `SafetyBar` does neither.
 */
export const RobotSafetyBar = externalizeComponent(
  observer((props: RobotSafetyBarProps) => {
    const {
      session,
      anchorOrigin,
      transformOrigin,
      compact = true,
      ...overrides
    } = props
    const { isVirtual, motionGroupId, operationMode, safetyState } = {
      ...(session && robotSafetyOf(session)),
      ...overrides,
    }
    if (
      isVirtual === undefined ||
      motionGroupId === undefined ||
      operationMode === undefined ||
      safetyState === undefined
    ) {
      return null
    }
    const gap = compact ? 1 : 2

    return (
      <Stack
        direction="row"
        gap={gap}
        alignItems="center"
        sx={{ height: "24px" }}
      >
        <RobotSafetyStateIndicator
          safetyState={safetyState}
          anchorOrigin={anchorOrigin}
          transformOrigin={transformOrigin}
          compact={compact}
        />

        <Divider orientation="vertical" flexItem />

        <RobotOperationModeIndicator
          operationMode={operationMode}
          anchorOrigin={anchorOrigin}
          transformOrigin={transformOrigin}
          compact={compact}
        />

        <Divider orientation="vertical" flexItem />

        <RobotControllerTypeIndicator
          isVirtual={isVirtual}
          motionGroupId={motionGroupId}
          anchorOrigin={anchorOrigin}
          transformOrigin={transformOrigin}
          compact={compact}
        />
      </Stack>
    )
  }),
)

export default RobotSafetyBar

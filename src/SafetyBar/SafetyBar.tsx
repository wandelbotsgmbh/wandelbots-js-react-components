import { cn } from "@wandelbots/hui"
import type { OperationMode, SafetyStateType } from "@wandelbots/nova-js/v2"
import { observer } from "mobx-react-lite"
import { externalizeComponent } from "../externalizeComponent"
import { Divider } from "../missing-in-hui/Divider"
import { ControllerTypeIndicator } from "./ControllerTypeIndicator"
import { OperationModeIndicator } from "./OperationModeIndicator"
import type { PopoverOrigin } from "./popoverOrigin"
import { SafetyStateIndicator } from "./SafetyStateIndicator"

export type { PopoverOrigin } from "./popoverOrigin"

export interface SafetyBarProps {
  isVirtual: boolean
  motionGroupId: string
  operationMode: OperationMode
  safetyState: SafetyStateType
  /** The point of an icon where its explanation starts. Default: bottom left. */
  anchorOrigin?: PopoverOrigin
  /** The point of the explanation that is at that point. Default: top left. */
  transformOrigin?: PopoverOrigin
  compact?: boolean
}

export const SafetyBar = externalizeComponent(
  observer(
    ({
      isVirtual,
      motionGroupId,
      operationMode,
      safetyState,
      anchorOrigin,
      transformOrigin,
      compact = true,
    }: SafetyBarProps) => {
      return (
        <div
          className={cn(
            "flex h-6 flex-row items-center",
            compact ? "gap-2" : "gap-4",
          )}
        >
          <SafetyStateIndicator
            safetyState={safetyState}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
            compact={compact}
          />

          <Divider orientation="vertical" />

          <OperationModeIndicator
            operationMode={operationMode}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
            compact={compact}
          />

          <Divider orientation="vertical" />

          <ControllerTypeIndicator
            isVirtual={isVirtual}
            motionGroupId={motionGroupId}
            anchorOrigin={anchorOrigin}
            transformOrigin={transformOrigin}
            compact={compact}
          />
        </div>
      )
    },
  ),
)

export default SafetyBar

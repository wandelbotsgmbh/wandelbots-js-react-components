import { observer } from "mobx-react-lite"
import { useId } from "react"
import { Trans, useTranslation } from "react-i18next"
import ControllerTypePhysicalIcon from "./icons/controller-type-physical.svg"
import ControllerTypeVirtualIcon from "./icons/controller-type-virtual.svg"
import { IndicatorWithExplanation } from "./IndicatorWithExplanation"
import type { PopoverOrigin } from "./popoverOrigin"

interface ControllerTypeIndicatorProps {
  isVirtual: boolean
  motionGroupId: string
  anchorOrigin?: PopoverOrigin
  transformOrigin?: PopoverOrigin
  compact: boolean
}

export const ControllerTypeIndicator = observer(
  ({
    isVirtual,
    motionGroupId,
    anchorOrigin,
    transformOrigin,
    compact,
  }: ControllerTypeIndicatorProps) => {
    const componentId = useId()
    const { t } = useTranslation()

    if (isVirtual) {
      return (
        <IndicatorWithExplanation
          id={`motion-group-virtual-${componentId}`}
          icon={ControllerTypeVirtualIcon}
          colorClassName="text-tertiary"
          name={t("SafetyBar.ControllerType.Virtual.lb")}
          label={compact ? null : t("SafetyBar.ControllerType.Virtual.lb")}
          explanation={
            <Trans
              i18nKey="SafetyBar.MotionGroup.Virtual.Explanation.lb"
              values={{
                motionGroupId,
              }}
            >
              Motion group <code>{motionGroupId}</code> refers to a virtual
              robot with no physical counterpart. It can be freely manipulated
              without special safety precautions.
            </Trans>
          }
          anchorOrigin={anchorOrigin}
          transformOrigin={transformOrigin}
        />
      )
    }

    return (
      <IndicatorWithExplanation
        id={`motion-group-physical-${componentId}`}
        icon={ControllerTypePhysicalIcon}
        colorClassName="text-primary"
        name={t("SafetyBar.ControllerType.Physical.lb")}
        label={compact ? null : t("SafetyBar.ControllerType.Physical.lb")}
        explanation={
          <Trans
            i18nKey="SafetyBar.MotionGroup.Physical.Explanation.lb"
            values={{
              motionGroupId,
            }}
            components={{ code: <code />, strong: <strong /> }}
          />
        }
        anchorOrigin={anchorOrigin}
        transformOrigin={transformOrigin}
      />
    )
  },
)

export default ControllerTypeIndicator

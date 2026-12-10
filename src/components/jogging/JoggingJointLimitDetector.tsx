import { cn } from "@wandelbots/hui"
import isEqual from "lodash-es/isEqual.js"
import { observer } from "mobx-react-lite"
import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Text } from "../../missing-in-hui/Text"
import { useAnimationFrame } from "../utils/hooks"
import type { JoggingStore } from "./JoggingStore"

/**
 * Monitors the active robot motion state and displays a message if
 * any joint limits are reached.
 */
export const JoggingJointLimitDetector = observer(
  ({ store }: { store: JoggingStore }) => {
    const { t } = useTranslation()

    const [jointLimitsReached, setJointLimitsReached] = useState(
      store.jogger.motionStream.rapidlyChangingMotionState.joint_limit_reached
        .limit_reached,
    )
    const jointLimitsReachedRef = useRef(jointLimitsReached)

    useAnimationFrame(() => {
      const newLimitsReached =
        store.jogger.motionStream.rapidlyChangingMotionState.joint_limit_reached
          .limit_reached

      if (!isEqual(jointLimitsReachedRef.current, newLimitsReached)) {
        jointLimitsReachedRef.current = newLimitsReached
        setJointLimitsReached(newLimitsReached)
      }
    })

    const jointLimitReachedIndices: number[] = []
    for (const [index, limitReached] of jointLimitsReached.entries()) {
      if (limitReached) jointLimitReachedIndices.push(index)
    }

    return (
      <div className="flex flex-row justify-center">
        <Text
          data-testid="jogging-joint-limit-detector"
          aria-label="jogging-joint-limit-detector"
          variant="body2"
          tone="error"
          className={cn(
            "text-xs leading-[1.2]",
            jointLimitReachedIndices.length ? "visible" : "invisible",
          )}
        >
          {t("Jogging.JointLimitsReached.lb", {
            jointNumbers: jointLimitReachedIndices.map((i) => i + 1).join(", "),
          })}
        </Text>
      </div>
    )
  },
)

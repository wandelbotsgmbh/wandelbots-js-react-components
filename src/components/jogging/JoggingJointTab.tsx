import { JointTypeEnum } from "@wandelbots/nova-js/v2"
import { observer } from "mobx-react-lite"
import { type ReactNode, useRef } from "react"
import { Divider } from "../../missing-in-hui/Divider"
import { Text } from "../../missing-in-hui/Text"
import { JoggingJointLimitDetector } from "./JoggingJointLimitDetector"
import { JoggingJointValueControl } from "./JoggingJointValueControl"
import type { JoggingStore } from "./JoggingStore"
import { JoggingVelocitySlider } from "./JoggingVelocitySlider"
import { StreamStateSection } from "./StreamStateSection"

export const JoggingJointTab = observer(
  ({ store, children }: { store: JoggingStore; children?: ReactNode }) => {
    // Counts the jog presses (see startJointJogging)
    const jogPress = useRef(0)

    async function startJointJogging(opts: {
      joint: number
      direction: "-" | "+"
    }) {
      const press = ++jogPress.current
      try {
        await store.activate()

        // The button was released (or another one pressed) while the
        // jogging websocket opened: this press moves nothing
        if (press !== jogPress.current) return

        await store.jogger.rotateJoints({
          joint: opts.joint,
          direction: opts.direction,
          velocityUnit:
            store.jointType === JointTypeEnum.PrismaticJoint ? "mm/s" : "rad/s",
          velocityValue:
            store.jointType === JointTypeEnum.PrismaticJoint
              ? store.translationVelocityMmPerSec
              : store.rotationVelocityRadsPerSec,
        })
      } catch (err) {
        console.error("Jogging failed:", err)
      }
    }

    async function stopJointJogging() {
      jogPress.current++
      await store.jogger.stop()
      await store.deactivate()
    }

    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
      <div
        data-testid="jogging-joint-tab"
        aria-label="jogging-joint-tab"
        className="box-border flex grow flex-col gap-4 px-6 py-[18px]"
      >
        <JoggingVelocitySlider
          store={store}
          useDegree={store.jointType === JointTypeEnum.RevoluteJoint}
        />

        <Divider />

        <div className="flex grow flex-col items-stretch justify-center">
          {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps */}
          <div
            data-testid="jogging-joint-value-controls-wrapper"
            aria-label="jogging-joint-value-controls-wrapper"
            className="flex flex-col items-center gap-6"
          >
            {store.jogger.motionStream.joints.map((joint) => {
              const jointLimits =
                store.motionGroupDescription.operation_limits.auto_limits
                  ?.joints?.[joint.index]?.position

              return (
                // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
                <div
                  key={`joint-${joint.index}`}
                  data-testid={`jogging-joint-value-control-${joint.index}`}
                  aria-label={`jogging-joint-value-control-${joint.index}`}
                  className="flex w-full flex-row items-center justify-center gap-3"
                >
                  {store.showJointsLegend && (
                    <Text tone={store.isLocked ? "disabled" : "secondary"}>
                      {`G${joint.index + 1}`}
                    </Text>
                  )}

                  <JoggingJointValueControl
                    disabled={store.isLocked}
                    lowerLimit={jointLimits?.lower_limit}
                    upperLimit={jointLimits?.upper_limit}
                    useDegree={store.jointType === JointTypeEnum.RevoluteJoint}
                    getValue={() => {
                      const value =
                        store.jogger.motionStream.rapidlyChangingMotionState
                          .joint_position[joint.index]
                      return value !== undefined ? value : undefined
                    }}
                    startJogging={(direction: "-" | "+") =>
                      startJointJogging({
                        joint: joint.index,
                        direction,
                      })
                    }
                    stopJogging={stopJointJogging}
                  />
                </div>
              )
            })}
          </div>
        </div>
        <JoggingJointLimitDetector store={store} />

        <Divider />
        <StreamStateSection store={store} />

        {children && <Divider />}

        {/* Custom content */}
        {children}
      </div>
    )
  },
)

import { JointTypeEnum } from "@wandelbots/nova-js/v2"
import {
  type ConnectedMotionGroup,
  JoggingJointValueControl,
  type JoggingStore,
  JointLimitGizmo,
  LoadingCover,
  useSmoothedMotionState,
  VelocitySlider,
  VelocitySliderLabel,
} from "@wandelbots/wandelbots-js-react-components"
import { observer } from "mobx-react-lite"
import { useMemo } from "react"
import { Text } from "../../../src/missing-in-hui/Text"
import { startJogging, stopJogging, useJoggingStore } from "../connections"
import {
  FitCamera,
  MotionGroupModel,
  NovaCoordinates,
  Viewport,
  ViewWithSidePanel,
} from "../scene"
import type { PageProps } from "."

/**
 * The robot with JointLimitGizmo (DH parameters, limits and joint positions
 * of the motion group), next to a JoggingJointValueControl per joint and the
 * VelocitySlider.
 */
export function JointLimitsPage({ instance, motionGroup }: PageProps) {
  const jogging = useJoggingStore(instance, motionGroup.motionGroupId)

  return (
    <ViewWithSidePanel
      view={
        <Viewport>
          <FitCamera>
            {(refit) => (
              <MotionGroupModel
                motionGroup={motionGroup}
                onModelLoaded={refit}
              />
            )}
          </FitCamera>
          <MotionGroupJointLimits motionGroup={motionGroup} />
        </Viewport>
      }
      panel={
        jogging.value ? (
          <JointControls store={jogging.value} />
        ) : (
          <LoadingCover message="Loading jogging" error={jogging.error} />
        )
      }
    />
  )
}

/**
 * JointLimitGizmo over the robot, with the same DH parameters and the same
 * smoothed joint positions as the robot. The gizmo draws in NOVA coordinates,
 * inside the mounting of the robot (see the documentation of JointLimitGizmo).
 */
const MotionGroupJointLimits = observer(
  ({ motionGroup }: { motionGroup: ConnectedMotionGroup }) => {
    // Robot smooths the joint positions in the same way
    const smoothed = useSmoothedMotionState(
      motionGroup.rapidlyChangingMotionState,
    )
    const dhParameters = useMemo(
      () => motionGroup.dhParameters ?? [],
      [motionGroup],
    )
    const limits = useMemo(
      () =>
        dhParameters.map(
          (_, index) =>
            motionGroup.description.operation_limits.auto_limits?.joints?.[
              index
            ]?.position ?? null,
        ),
      [motionGroup, dhParameters],
    )

    return (
      <group
        position={motionGroup.mountingPosition}
        quaternion={motionGroup.mountingQuaternion}
      >
        <NovaCoordinates>
          <JointLimitGizmo
            dhParameters={dhParameters}
            chainOffset={motionGroup.description.kinematic_chain_offset}
            limits={limits}
            jointPositions={[...smoothed.joint_position]}
            size={0.12}
          />
        </NovaCoordinates>
      </group>
    )
  },
)

/** The joint jogging of JoggingPanel, built from the public parts */
const JointControls = observer(({ store }: { store: JoggingStore }) => {
  const revolute = store.jointType === JointTypeEnum.RevoluteJoint

  return (
    <div className="box-border flex flex-col gap-6 p-6">
      <Text variant="body2" tone="secondary">
        A JoggingJointValueControl per joint and the VelocitySlider, with a
        JoggingStore of {store.jogger.motionGroupId}. The limits are the auto
        limits of the motion group.
      </Text>
      <VelocitySlider
        store={store}
        useDegree={revolute}
        velocity={store.velocityInDisplayUnits(revolute)}
        min={store.minVelocityInDisplayUnits(revolute)}
        max={store.maxVelocityInDisplayUnits(revolute)}
        onVelocityChange={store.setVelocityFromSlider}
        disabled={store.isLocked}
        renderValue={(value) => (
          <VelocitySliderLabel
            value={`${value} ${revolute ? "°/s" : "mm/s"}`}
          />
        )}
      />
      {store.jogger.motionStream.joints.map(({ index }) => {
        const limits =
          store.motionGroupDescription.operation_limits.auto_limits?.joints?.[
            index
          ]?.position
        return (
          <div key={index} className="flex flex-row items-center gap-4">
            <Text tone="secondary" className="w-6 shrink-0">
              J{index + 1}
            </Text>
            <JoggingJointValueControl
              useDegree={revolute}
              lowerLimit={limits?.lower_limit}
              upperLimit={limits?.upper_limit}
              disabled={store.isLocked}
              getValue={() =>
                store.jogger.motionStream.rapidlyChangingMotionState
                  .joint_position[index]
              }
              startJogging={(direction) =>
                startJogging(store, { joint: index, direction })
              }
              stopJogging={() => stopJogging(store)}
            />
          </div>
        )
      })}
    </div>
  )
})

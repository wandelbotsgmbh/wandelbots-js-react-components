import {
  degreesToRadians,
  radiansToDegrees,
  XYZ_TO_VECTOR,
} from "@wandelbots/nova-js"
import { observer } from "mobx-react-lite"
import { useRef } from "react"
import { useTranslation } from "react-i18next"
import XAxisIcon from "../../icons/axis-x.svg"
import YAxisIcon from "../../icons/axis-y.svg"
import ZAxisIcon from "../../icons/axis-z.svg"
import RotationIcon from "../../icons/rotation.svg"
import type { Vector3Simple } from "../../lib/JoggerConnection"
import { Divider } from "../../missing-in-hui/Divider"
import { Text } from "../../missing-in-hui/Text"
import { ToggleGroup, ToggleGroupItem } from "../../missing-in-hui/ToggleGroup"
import { JoggingCartesianAxisControl } from "./JoggingCartesianAxisControl"
import { cartesianAxisColors } from "./joggingColors"
import { JoggingJointLimitDetector } from "./JoggingJointLimitDetector"
import { JoggingOptions } from "./JoggingOptions"
import type {
  DiscreteIncrementOption,
  JoggingAxis,
  JoggingDirection,
  JoggingStore,
} from "./JoggingStore"
import { JoggingVelocitySlider } from "./JoggingVelocitySlider"
import { StreamStateSection } from "./StreamStateSection"

type JoggingCartesianOpts = {
  axis: JoggingAxis
  motionType: "translate" | "rotate"
  direction: JoggingDirection
}

export const JoggingCartesianTab = observer(
  ({
    store,
    children,
  }: {
    store: JoggingStore
    children?: React.ReactNode
  }) => {
    const { t } = useTranslation()
    // Counts the presses of continuous jogging (see startCartesianJogging)
    const jogPress = useRef(0)

    function onMotionTypeChange(newMotionType: string) {
      if (newMotionType === "translate" || newMotionType === "rotate")
        store.setSelectedCartesianMotionType(newMotionType)
    }

    async function runIncrementalCartesianJog(
      opts: JoggingCartesianOpts,
      increment: DiscreteIncrementOption,
    ) {
      const jogger = await store.activate()

      const tcpPose = jogger.motionStream.rapidlyChangingMotionState.tcp_pose
      const jointPosition = jogger.motionStream.rapidlyChangingMotionState
        .joint_position as Vector3Simple
      if (!tcpPose) return

      await store.withMotionLock(async () => {
        try {
          store.setCurrentIncrementJog({
            axis: opts.axis,
            direction: opts.direction,
          })
          await store.jogger.runIncrementalCartesianMotion({
            currentTcpPose: tcpPose,
            currentJoints: jointPosition,
            coordSystemId: store.activeCoordSystemId,
            velocityInRelevantUnits:
              store.selectedCartesianMotionType === "translate"
                ? store.translationVelocityMmPerSec
                : store.rotationVelocityRadsPerSec,
            axis: opts.axis,
            direction: opts.direction,
            motion:
              store.selectedCartesianMotionType === "translate"
                ? {
                    type: "translate",
                    distanceMm: increment.mm,
                  }
                : {
                    type: "rotate",
                    distanceRads: degreesToRadians(increment.degrees),
                  },
          })
        } finally {
          store.setCurrentIncrementJog(null)
          await store.deactivate()
        }
      })
    }

    async function startCartesianJogging(opts: JoggingCartesianOpts) {
      if (store.isLocked) return

      const press = ++jogPress.current
      try {
        await store.activate()

        // The button was released (or another one pressed) while the
        // jogging websocket opened: this press moves nothing
        if (press !== jogPress.current) return

        if (store.activeDiscreteIncrement) {
          return await runIncrementalCartesianJog(
            opts,
            store.activeDiscreteIncrement,
          )
        }

        if (opts.motionType === "translate") {
          await store.jogger.translateTCP({
            axis: opts.axis,
            direction: opts.direction,
            velocityMmPerSec: store.translationVelocityMmPerSec,
          })
        } else {
          await store.jogger.rotateTCP({
            axis: opts.axis,
            direction: opts.direction,
            velocityRadsPerSec: store.rotationVelocityRadsPerSec,
          })
        }
      } catch (err) {
        console.error("Jogging failed:", err)
      }
    }

    async function stopJogging() {
      if (store.isLocked) return

      if (store.activeDiscreteIncrement) {
        return
      }

      jogPress.current++
      await store.deactivate()
    }

    const axisList = [
      {
        id: "x",
        icon: <XAxisIcon />,
        colors: cartesianAxisColors.X,
      },
      {
        id: "y",
        icon: <YAxisIcon />,
        colors: cartesianAxisColors.Y,
      },
      {
        id: "z",
        icon: <ZAxisIcon />,
        colors: cartesianAxisColors.Z,
      },
    ] as const

    function formatMM(value: number) {
      return t("General.mm.variable", { amount: value.toFixed(1) })
    }

    function formatDegrees(value: number) {
      return t("General.degree.variable", {
        amount: radiansToDegrees(value).toFixed(1),
      })
    }

    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
      <div
        data-testid="jogging-cartesian-tab"
        aria-label="jogging-cartesian-tab"
        className="box-border flex grow flex-col gap-4 px-6 py-[18px]"
      >
        <div className="flex flex-col gap-4">
          <JoggingOptions
            store={store}
            useDegree={store.selectedCartesianMotionType === "rotate"}
          />

          <JoggingVelocitySlider
            store={store}
            useDegree={store.selectedCartesianMotionType === "rotate"}
          />

          <Divider />
        </div>

        <div className="mx-auto flex grow flex-col justify-center gap-6">
          <div className="flex grow flex-col items-center justify-center gap-6">
            {/* Translate or rotate toggle */}
            <ToggleGroup
              variant="segmented"
              value={store.selectedCartesianMotionType}
              onValueChange={onMotionTypeChange}
              aria-label={t("Jogging.Cartesian.MotionType.lb")}
              className="justify-center"
            >
              <ToggleGroupItem value="translate">
                {t("Jogging.Cartesian.Translation.bt")}
              </ToggleGroupItem>
              <ToggleGroupItem value="rotate">
                {t("Jogging.Cartesian.Rotation.bt")}
              </ToggleGroupItem>
            </ToggleGroup>

            {/* Cartesian translate jogging */}
            {store.selectedCartesianMotionType === "translate" &&
              axisList.map((axis) => (
                <JoggingCartesianAxisControl
                  key={axis.id}
                  data-testid={`jogging-cartesian-axis-control-${axis.id}`}
                  aria-label={`jogging-cartesian-axis-control-${axis.id}`}
                  colors={axis.colors}
                  disabled={store.isLocked}
                  activeJoggingDirection={
                    store.incrementJogInProgress?.axis === axis.id
                      ? store.incrementJogInProgress.direction
                      : undefined
                  }
                  label={
                    <>
                      {axis.icon}
                      <Text
                        as="span"
                        className="text-2xl text-foreground"
                        style={{ color: axis.colors?.labelColor }}
                      >
                        {axis.id.toUpperCase()}
                      </Text>
                    </>
                  }
                  getDisplayedValue={() =>
                    formatMM(
                      store.jogger.motionStream.rapidlyChangingMotionState
                        .tcp_pose?.position?.[XYZ_TO_VECTOR[axis.id]] || 0,
                    )
                  }
                  startJogging={(direction: "-" | "+") =>
                    startCartesianJogging({
                      axis: axis.id,
                      motionType: "translate",
                      direction,
                    })
                  }
                  stopJogging={stopJogging}
                />
              ))}

            {/* Cartesian rotate jogging */}
            {store.selectedCartesianMotionType === "rotate" &&
              axisList.map((axis) => (
                <JoggingCartesianAxisControl
                  key={axis.id}
                  data-testid={`jogging-cartesian-axis-control-${axis.id}`}
                  aria-label={`jogging-cartesian-axis-control-${axis.id}`}
                  colors={axis.colors}
                  disabled={store.isLocked}
                  activeJoggingDirection={
                    store.incrementJogInProgress?.axis === axis.id
                      ? store.incrementJogInProgress.direction
                      : undefined
                  }
                  label={
                    <>
                      <RotationIcon />
                      <Text
                        as="span"
                        className="text-2xl text-foreground"
                        style={{ color: axis.colors?.labelColor }}
                      >
                        {axis.id.toUpperCase()}
                      </Text>
                    </>
                  }
                  getDisplayedValue={() =>
                    formatDegrees(
                      store.jogger.motionStream.rapidlyChangingMotionState
                        .tcp_pose?.orientation?.[XYZ_TO_VECTOR[axis.id]] || 0,
                    )
                  }
                  startJogging={(direction: "-" | "+") =>
                    startCartesianJogging({
                      axis: axis.id,
                      motionType: "rotate",
                      direction,
                    })
                  }
                  stopJogging={stopJogging}
                />
              ))}
          </div>
        </div>

        {/* Show message if joint limits reached */}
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

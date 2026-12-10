import { Button, Switch } from "@wandelbots/hui"
import type { Pose } from "@wandelbots/nova-js/v2"
import {
  type ConnectedMotionGroup,
  JoggingPanel,
  MotionGroupVisualizer,
  MotionGroupVisualizerExact,
  poseEqual,
  TrajectoryRenderer,
} from "@wandelbots/wandelbots-js-react-components"
import { observable, reaction, toJS } from "mobx"
import { observer, useLocalObservable } from "mobx-react-lite"
import { useEffect, useMemo, useState } from "react"
import { Text } from "../../../src/missing-in-hui/Text"
import { useAsync } from "../connections"
import { FitCamera, ViewPanel, Viewport, ViewWithSidePanel } from "../scene"
import type { PageProps } from "."

/** The recorded TCP path keeps at most this number of points */
const MAX_TCP_PATH_POINTS = 1000

/**
 * The start page: the 3D view of the motion group with the TCP path that it
 * moved, and the JoggingPanel on the right side (layout as in RobotPad).
 */
export function JoggingPage({ instance, motionGroup }: PageProps) {
  const [exact, setExact] = useState(false)
  const tcpPath = useTcpPath(motionGroup)
  // MotionGroupVisualizer needs the inverse solver of the kinematic model to
  // tell a robot from a linear axis or a turntable
  const kinematics = useAsync(motionGroup.modelFromController, (model) =>
    instance.nova.api.motionGroupModels.getMotionGroupKinematicModel(model),
  )
  const dhParameters = useMemo(
    () => motionGroup.dhParameters ?? [],
    [motionGroup],
  )
  const Visualizer = exact ? MotionGroupVisualizerExact : MotionGroupVisualizer

  const view = (
    <>
      <Viewport>
        {kinematics.value && (
          <FitCamera>
            {(refit) => (
              <Visualizer
                instanceUrl={instance.url}
                getModel={instance.getModel}
                modelFromController={motionGroup.modelFromController}
                rapidlyChangingMotionState={
                  motionGroup.rapidlyChangingMotionState
                }
                dhParameters={dhParameters}
                inverseSolver={kinematics.value?.inverse_solver}
                chainOffsetPosition={motionGroup.mountingPosition}
                chainOffsetQuaternion={motionGroup.mountingQuaternion}
                postModelRender={refit}
              />
            )}
          </FitCamera>
        )}
        <RecordedTcpPath tcpPath={tcpPath} />
      </Viewport>
      <ViewPanel>
        <Switch
          checked={exact}
          onCheckedChange={setExact}
          label="Exact (MotionGroupVisualizerExact, no smoothing)"
          labelPlacement="end"
        />
        <TcpPathControls tcpPath={tcpPath} />
        {kinematics.error !== undefined && (
          <Text variant="body2" tone="error">
            No kinematic model of {motionGroup.modelFromController}:{" "}
            {String(kinematics.error)}
          </Text>
        )}
      </ViewPanel>
    </>
  )

  return (
    <ViewWithSidePanel
      view={view}
      panel={
        <JoggingPanel
          nova={instance.nova}
          motionGroupId={motionGroup.motionGroupId}
          cellId={instance.cellId}
          className="h-full"
        />
      }
    />
  )
}

type TcpPath = {
  points: Pose[]
  add(pose: Pose): void
  clear(): void
}

/** Records the TCP poses of the motion state while the robot moves */
function useTcpPath(motionGroup: ConnectedMotionGroup): TcpPath {
  const tcpPath = useLocalObservable<TcpPath>(
    () => ({
      points: [],
      add(pose) {
        const last = this.points[this.points.length - 1]
        // Only a pose that differs by more than about 1 mm
        if (last && poseEqual(last, pose, 1)) return
        this.points = [...this.points, pose].slice(-MAX_TCP_PATH_POINTS)
      },
      clear() {
        this.points = []
      },
    }),
    { points: observable.ref },
  )

  useEffect(
    () =>
      reaction(
        () => motionGroup.rapidlyChangingMotionState.tcp_pose,
        (pose) => {
          if (pose?.position) tcpPath.add(toJS(pose))
        },
      ),
    [motionGroup, tcpPath],
  )

  return tcpPath
}

const RecordedTcpPath = observer(({ tcpPath }: { tcpPath: TcpPath }) => (
  <TrajectoryRenderer trajectory={tcpPath.points} />
))

const TcpPathControls = observer(({ tcpPath }: { tcpPath: TcpPath }) => (
  <div className="flex flex-row items-center gap-4">
    <Text variant="body2" tone="secondary">
      TCP path (TrajectoryRenderer): {tcpPath.points.length} of at most{" "}
      {MAX_TCP_PATH_POINTS} points
    </Text>
    <Button
      variant="secondary"
      size="sm"
      onClick={tcpPath.clear}
      disabled={tcpPath.points.length === 0}
    >
      Clear
    </Button>
  </div>
))

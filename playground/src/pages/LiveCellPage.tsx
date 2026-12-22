import Divider from "@mui/material/Divider"
import FormControlLabel from "@mui/material/FormControlLabel"
import Stack from "@mui/material/Stack"
import { useTheme } from "@mui/material/styles"
import Switch from "@mui/material/Switch"
import Typography from "@mui/material/Typography"
import type { Pose } from "@wandelbots/nova-js/v2"
import { SecondaryButton } from "@wandelbots/mui"
import { RobotCanvas } from "@wandelbots/wandelbots-js-react-components"
import { observer } from "mobx-react-lite"
import { useMemo, useState } from "react"
import { CellFramesScene } from "../../../src/components/cellFrames/CellFramesScene"
import {
  FrameTriad,
  OVERLAY_RENDER_ORDER,
  useFrameLabelStyles,
} from "../../../src/components/cellFrames/FrameTriad"
import { inMetres } from "../../../src/components/cellFrames/cellMotionGroup"
import {
  composePoses,
  type PlainPose,
  poseOf,
  rotationVectorOfQuaternion,
} from "../../../src/lib/poseMath"
import { PositionFields } from "../liveCell/fields"
import { useAsync } from "../connections"
import type { PlaygroundInstance } from "../instance"
import {
  cellMotionGroupOf,
  type LiveMotionGroup,
  liveMotionGroupOf,
  tcpInControllerWorld,
} from "../liveCell/liveMotionGroup"
import { discoverCell, useLiveSources } from "../liveCell/liveSources"
import { type TargetGhost, useTargetGhosts } from "../liveCell/useTargetGhosts"
import { ViewWithSidePanel } from "../scene"
import type { StandalonePageProps } from "."

// A target in nova_world for the ghosts: in front of the cell's origin,
// the tool pointing down
const DEFAULT_TARGET: Pose = {
  position: [600, 0, 400],
  orientation: [Math.PI, 0, 0],
}

/**
 * All motion groups of the instance's cell in one scene, in nova_world: each
 * controller's world placed by the inverse of the nova_world it lists, each
 * robot at its published mounting with its kinematic chain offset, its live
 * joints and TCP, and the controllers' coordinate systems. A target in
 * nova_world shows each robot's joints for it as a ghost, from the
 * instance's inverse kinematics. The page only reads: it activates, jogs and
 * moves no robot.
 */
export function LiveCellPage({ instance }: StandalonePageProps) {
  if (!instance) {
    return (
      <Stack sx={{ p: 3 }}>
        <Typography>
          This page shows the motion groups of a NOVA instance. Start the
          playground with NOVA_INSTANCE_URL.
        </Typography>
      </Stack>
    )
  }
  return <LiveCell instance={instance} />
}

function LiveCell({ instance }: { instance: PlaygroundInstance }) {
  const theme = useTheme()
  const [discovery, setDiscovery] = useState(0)
  const cell = useAsync(`${instance.cellId}#${discovery}`, () =>
    discoverCell(instance),
  )
  const motionGroupIds = useMemo(
    () => cell.value?.flatMap((controller) => controller.motionGroups) ?? [],
    [cell.value],
  )
  const sources = useLiveSources(instance, motionGroupIds)
  const liveMotionGroups = useMemo(
    () =>
      sources.flatMap((entry) =>
        "source" in entry ? [liveMotionGroupOf(entry.source)] : [],
      ),
    [sources],
  )

  const [showChains, setShowChains] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [showTcps, setShowTcps] = useState(true)
  const [showCoordinateSystems, setShowCoordinateSystems] = useState(false)
  const [showTarget, setShowTarget] = useState(true)
  const [target, setTarget] = useState(DEFAULT_TARGET)
  const ghosts = useTargetGhosts(
    instance,
    liveMotionGroups,
    showTarget ? target : null,
  )

  const palette = [
    theme.palette.primary.main,
    theme.palette.warning.main,
    theme.palette.success.main,
    theme.palette.info.main,
    theme.palette.secondary.main,
    theme.palette.error.main,
  ]
  const colorOf = (index: number) => palette[index % palette.length] as string
  const motionGroups = liveMotionGroups.map((live, index) =>
    cellMotionGroupOf(
      instance,
      live,
      colorOf(index),
      showTarget ? ghosts[live.motionGroupId]?.joints : null,
    ),
  )

  // One set of coordinate systems per controller
  const controllers = liveMotionGroups.filter(
    (live, index) =>
      liveMotionGroups.findIndex(
        (other) => other.controllerId === live.controllerId,
      ) === index,
  )

  return (
    <ViewWithSidePanel
      view={
        <RobotCanvas orbitTarget={[0, 0, 0.6]}>
          <CellFramesScene
            motionGroups={motionGroups}
            target={showTarget ? target : undefined}
            onTargetChange={setTarget}
            showChains={showChains}
            showLabels={showLabels}
          >
            {showTcps &&
              liveMotionGroups.map((live, index) => (
                <LiveTcp
                  key={live.motionGroupId}
                  live={live}
                  color={colorOf(index)}
                  showLabel={showLabels}
                />
              ))}
            {showCoordinateSystems && (
              <ControllerCoordinateSystems
                controllers={controllers}
                showLabels={showLabels}
              />
            )}
          </CellFramesScene>
        </RobotCanvas>
      }
      panel={
        <Stack gap={2} sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">
            The motion groups of the cell "{instance.cellId}" in nova_world:
            each controller's world is placed by the nova_world it lists. Only
            read: no robot moves.
          </Typography>
          <Stack direction="row" gap={1} alignItems="center">
            <Typography variant="body2" sx={{ flex: 1 }}>
              {cell.value
                ? `${cell.value.length} controllers, ${motionGroupIds.length} motion groups`
                : cell.error
                  ? `The cell could not be read: ${String(cell.error)}`
                  : "Reading the cell..."}
            </Typography>
            <SecondaryButton
              size="small"
              onClick={() => setDiscovery((count) => count + 1)}
            >
              Read again
            </SecondaryButton>
          </Stack>
          {cell.value
            ?.filter((controller) => controller.motionGroups.length === 0)
            .map((controller) => (
              <Typography
                key={controller.controller}
                variant="caption"
                color="text.secondary"
              >
                {controller.controller}: no motion groups yet
                {controller.error ? ` (${controller.error})` : ""}
              </Typography>
            ))}
          {sources
            .filter((entry) => !("source" in entry))
            .map((entry) => (
              <Typography
                key={entry.motionGroupId}
                variant="caption"
                color={"error" in entry ? "error" : "text.secondary"}
              >
                {entry.motionGroupId}:{" "}
                {"error" in entry ? entry.error : "connecting..."}
              </Typography>
            ))}

          <Stack gap={1}>
            <FormControlLabel
              control={
                <Switch
                  checked={showTarget}
                  onChange={(event) => setShowTarget(event.target.checked)}
                />
              }
              label="Target in nova_world, with each robot's joints as a ghost"
            />
            {showTarget && (
              <>
                <PositionFields
                  label="Target"
                  position={target.position ?? [0, 0, 0]}
                  onChange={(position) => setTarget({ ...target, position })}
                />
                <Typography variant="caption" color="text.secondary">
                  The flange reaches the target, the tool pointing down. Inverse
                  kinematics of the instance; nothing moves.
                </Typography>
              </>
            )}
          </Stack>

          {liveMotionGroups.map((live, index) => (
            <Stack key={live.motionGroupId} gap={2}>
              <Divider />
              <MotionGroupDetails
                live={live}
                color={colorOf(index)}
                ghost={showTarget ? ghosts[live.motionGroupId] : undefined}
              />
            </Stack>
          ))}

          <Divider />
          <Stack>
            {(
              [
                ["Live TCPs", showTcps, setShowTcps],
                [
                  "Coordinate systems of the controllers",
                  showCoordinateSystems,
                  setShowCoordinateSystems,
                ],
                [
                  "Chains: nova_world → world → DH start, base → DH start",
                  showChains,
                  setShowChains,
                ],
                ["Names of the frames", showLabels, setShowLabels],
              ] as const
            ).map(([label, checked, setChecked]) => (
              <FormControlLabel
                key={label}
                control={
                  <Switch
                    checked={checked}
                    onChange={(event) => setChecked(event.target.checked)}
                  />
                }
                label={label}
              />
            ))}
          </Stack>
        </Stack>
      }
    />
  )
}

/** The live TCP in nova_world, or null for a motion group without one */
function liveTcpOf(live: LiveMotionGroup): {
  inNovaWorld: PlainPose
  inControllerWorld: PlainPose
} | null {
  const { state, coordinateSystems } = live.source
  const tcp = tcpInControllerWorld(state, coordinateSystems)
  return tcp
    ? {
        inControllerWorld: tcp,
        inNovaWorld: composePoses(live.controllerWorld, tcp),
      }
    : null
}

/** A motion group's live TCP in the scene: follows its state stream */
const LiveTcp = observer(function LiveTcp({
  live,
  color,
  showLabel,
}: {
  live: LiveMotionGroup
  color: string
  showLabel: boolean
}) {
  const { plain } = useFrameLabelStyles()
  const style = useMemo(() => ({ ...plain, accent: color }), [plain, color])
  const tcp = liveTcpOf(live)
  if (!tcp) return null
  return (
    <FrameTriad
      pose={inMetres(tcp.inNovaWorld)}
      size={0.1}
      label={showLabel ? `TCP · ${live.motionGroupId}` : undefined}
      labelStyle={style}
    >
      <mesh renderOrder={OVERLAY_RENDER_ORDER}>
        <sphereGeometry args={[0.012, 16, 16]} />
        <meshBasicMaterial color={color} depthTest={false} />
      </mesh>
    </FrameTriad>
  )
})

/**
 * Every coordinate system of each controller, placed by its own
 * controller's nova_world. All controllers' nova_world land on one frame.
 */
function ControllerCoordinateSystems({
  controllers,
  showLabels,
}: {
  controllers: LiveMotionGroup[]
  showLabels: boolean
}) {
  const { plain } = useFrameLabelStyles()
  // Names of frames at one place one below the other, below the names of
  // the scene's own frames there
  const placed: PlainPose["position"][] = []
  return (
    <>
      {controllers.flatMap((live) =>
        live.coordinateSystems.map((coordinateSystem) => {
          const position = coordinateSystem.pose.position
          const line =
            2 +
            placed.filter(
              (other) =>
                Math.hypot(
                  other[0] - position[0],
                  other[1] - position[1],
                  other[2] - position[2],
                ) < 1,
            ).length
          placed.push(position)
          return (
            <FrameTriad
              key={`${live.controllerId}/${coordinateSystem.id}`}
              pose={inMetres(coordinateSystem.pose)}
              size={0.12}
              label={
                showLabels
                  ? `${coordinateSystem.id} · ${live.controllerId}`
                  : undefined
              }
              labelStyle={plain}
              labelLine={line}
            />
          )
        }),
      )}
    </>
  )
}

const MotionGroupDetails = observer(function MotionGroupDetails({
  live,
  color,
  ghost,
}: {
  live: LiveMotionGroup
  color: string
  ghost?: TargetGhost
}) {
  const tcp = liveTcpOf(live)
  const offset = live.chainOffset
  return (
    <Stack gap={0.5} sx={{ pl: 1.5, borderLeft: 3, borderColor: color }}>
      <Typography variant="subtitle2">
        {live.motionGroupId} · {live.model}
      </Typography>
      <Detail name="Mounting (base in world)" value={formatPose(poseOf(live.mounting))} />
      <Detail
        name="Kinematic chain offset"
        value={offset ? formatPose(poseOf(offset)) : "none"}
      />
      <Detail
        name="nova_world, as the controller lists it"
        value={
          live.novaWorld
            ? formatPose(live.novaWorld)
            : "not listed (older controller): taken as its world"
        }
      />
      <Detail
        name="Live TCP in nova_world"
        value={tcp ? formatPose(tcp.inNovaWorld) : "none"}
      />
      <Detail
        name={`Live TCP in the world of ${live.controllerId}`}
        value={tcp ? formatPose(tcp.inControllerWorld) : "none"}
      />
      {ghost && (
        <Detail
          name="Joints for the target"
          value={
            ghost.joints
              ? ghost.joints.map((joint) => joint.toFixed(3)).join(", ")
              : `out of reach${ghost.error ? ` (${ghost.error})` : ""}`
          }
        />
      )}
    </Stack>
  )
})

function Detail({ name, value }: { name: string; value: string }) {
  return (
    <Typography variant="caption" sx={{ fontVariantNumeric: "tabular-nums" }}>
      <Typography component="span" variant="caption" color="text.secondary">
        {name}:{" "}
      </Typography>
      {value}
    </Typography>
  )
}

/** A pose in mm as "[x, y, z] mm, [rx, ry, rz]" */
function formatPose(pose: PlainPose): string {
  const number = (value: number, digits: number) => {
    const text = value.toFixed(digits)
    return Number(text) === 0 ? (0).toFixed(digits) : text
  }
  const position = pose.position.map((value) => number(value, 1)).join(", ")
  const rotation = rotationVectorOfQuaternion(pose.quaternion)
    .map((value) => number(value, 3))
    .join(", ")
  return `[${position}] mm, [${rotation}]`
}

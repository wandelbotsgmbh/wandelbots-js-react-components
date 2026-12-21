import { useTheme } from "@mui/material/styles"
import { Line, PivotControls } from "@react-three/drei"
import type { MotionGroupState, Pose } from "@wandelbots/nova-js/v2"
import { useMemo } from "react"
import { DoubleSide, Matrix4, Quaternion, Vector3 } from "three"
import type { CellFrames } from "../../lib/cellFrames"
import { type PlainPose, poseOf } from "../../lib/poseMath"
import {
  RobotSceneView,
  type RobotSceneViewProps,
} from "../robotScene/RobotSceneView"
import {
  type CellMotionGroup,
  framesOfMotionGroup,
  inMetres,
} from "./cellMotionGroup"
import {
  type FrameLabelStyle,
  FrameTriad,
  OVERLAY_RENDER_ORDER,
} from "./FrameTriad"

/** Props of {@link CellFramesScene} */
export type CellFramesSceneProps = {
  /** The motion groups of the cell, each drawn at its mounting */
  motionGroups: CellMotionGroup[]
  /** A pose taught in nova_world (mm); none if left out */
  target?: Pose
  /** Called while the target is dragged; without it, it cannot be dragged */
  onTargetChange?: (target: Pose) => void
  /**
   * Whether the chains are drawn as lines: nova_world → motion group world
   * → (mounting) → DH start, and base plate → DH start (the kinematic chain
   * offset). Default: true
   */
  showChains?: boolean
  /** Whether the frames are named in the view. Default: true */
  showLabels?: boolean
  /** Gives the URL of a robot's model file; see `RobotSceneView` */
  getModel?: RobotSceneViewProps["getModel"]
}

const NOVA_WORLD: PlainPose = {
  position: [0, 0, 0],
  quaternion: { x: 0, y: 0, z: 0, w: 1 },
}

/**
 * The motion groups of one cell in one scene, in nova_world: the frame
 * nova_world at the origin, and for each motion group its robot, its world
 * (the controller's default world, which a kinematic chain offset shifts
 * away from nova_world), its DH start and its base plate, and the chains
 * between them. A target taught in nova_world is drawn once, for all motion
 * groups.
 *
 * Props in, nothing out: the joints come from the app (a robot session, or
 * an inverse kinematics of its own). For a React Three Fiber canvas in
 * NOVA's coordinates, such as `RobotCanvas`.
 */
export function CellFramesScene({
  motionGroups,
  target,
  onTargetChange,
  showChains = true,
  showLabels = true,
  getModel,
}: CellFramesSceneProps) {
  const theme = useTheme()
  const neutral = theme.palette.text.primary
  // Made again only for another theme: a new style draws the names again
  const labelStyle = useMemo<FrameLabelStyle>(
    () => ({
      fontFamily: theme.typography.fontFamily ?? "sans-serif",
      fontSize: 11,
      color: theme.palette.text.primary,
      background: theme.palette.background.paper,
    }),
    [theme],
  )
  const strongLabelStyle = useMemo<FrameLabelStyle>(
    () => ({ ...labelStyle, fontWeight: 600 }),
    [labelStyle],
  )
  const labelLines = useMemo(() => labelLinesOf(motionGroups), [motionGroups])

  return (
    <>
      <FrameTriad
        pose={NOVA_WORLD}
        size={0.4}
        label={showLabels ? "nova_world" : undefined}
        labelStyle={strongLabelStyle}
      >
        <FrameRing radius={0.06} color={neutral} />
      </FrameTriad>

      {motionGroups.map((motionGroup, index) => (
        <CellMotionGroupFrames
          key={motionGroup.id}
          motionGroup={motionGroup}
          lighting={index === 0}
          labelLines={labelLines.get(motionGroup.id)}
          showChains={showChains}
          labelStyle={showLabels ? labelStyle : undefined}
          getModel={getModel}
        />
      ))}

      {target && (
        <CellTarget
          target={target}
          color={neutral}
          onTargetChange={onTargetChange}
          labelStyle={showLabels ? strongLabelStyle : undefined}
        />
      )}
    </>
  )
}

/** The line of each frame's name, counted down from the frame */
type LabelLines = Record<keyof CellFrames, number>

/**
 * The lines of the frames' names: a name below the names of the frames
 * before it at the same place, such as a motion group world at nova_world
 * or a DH start at the base plate (no kinematic chain offset)
 */
function labelLinesOf(
  motionGroups: CellMotionGroup[],
): Map<string, LabelLines> {
  const placed: (readonly number[])[] = [[0, 0, 0]]
  const lineAt = (position: readonly number[]) => {
    const line = placed.filter(
      (other) =>
        Math.hypot(
          (other[0] ?? 0) - (position[0] ?? 0),
          (other[1] ?? 0) - (position[1] ?? 0),
          (other[2] ?? 0) - (position[2] ?? 0),
        ) < 1,
    ).length
    placed.push(position)
    return line
  }
  return new Map(
    motionGroups.map((motionGroup) => {
      const frames = framesOfMotionGroup(motionGroup)
      return [
        motionGroup.id,
        {
          motionGroupWorld: lineAt(frames.motionGroupWorld.position),
          base: lineAt(frames.base.position),
          dhStart: lineAt(frames.dhStart.position),
        },
      ]
    }),
  )
}

function CellMotionGroupFrames({
  motionGroup,
  lighting,
  labelLines,
  showChains,
  labelStyle,
  getModel,
}: {
  motionGroup: CellMotionGroup
  lighting: boolean
  labelLines?: LabelLines
  showChains: boolean
  labelStyle?: FrameLabelStyle
  getModel?: RobotSceneViewProps["getModel"]
}) {
  const { color, name, joints } = motionGroup
  const frames = useMemo(() => {
    const inMm: CellFrames = framesOfMotionGroup(motionGroup)
    return {
      motionGroupWorld: inMetres(inMm.motionGroupWorld),
      dhStart: inMetres(inMm.dhStart),
      base: inMetres(inMm.base),
    }
  }, [motionGroup])

  const motionState = useMemo<MotionGroupState>(
    () => ({
      timestamp: "",
      sequence_number: 0,
      motion_group: motionGroup.id,
      controller: "",
      joint_position: joints,
      joint_limit_reached: { limit_reached: [] },
      standstill: true,
      description_revision: 0,
    }),
    [motionGroup.id, joints],
  )

  const { x, y, z, w } = frames.base.quaternion
  const label = (frame: string) =>
    labelStyle ? `${frame} · ${name}` : undefined
  const styled = useMemo(
    () => labelStyle && { ...labelStyle, accent: color },
    [labelStyle, color],
  )

  return (
    <>
      <RobotSceneView
        robot={{
          ...motionGroup.robot,
          rapidlyChangingMotionState: motionState,
          mountingPosition: [...frames.base.position],
          mountingQuaternion: new Quaternion(x, y, z, w),
        }}
        getModel={getModel}
        lighting={lighting}
      />

      <FrameTriad
        pose={frames.motionGroupWorld}
        size={0.3}
        label={label("motion_group_world")}
        labelStyle={styled}
        labelLine={labelLines?.motionGroupWorld}
      >
        <FrameRing radius={0.05} color={color} />
      </FrameTriad>
      <FrameTriad
        pose={frames.dhStart}
        size={0.15}
        label={label("DH start")}
        labelStyle={styled}
        labelLine={labelLines?.dhStart}
      >
        <mesh renderOrder={OVERLAY_RENDER_ORDER}>
          <sphereGeometry args={[0.02, 16, 16]} />
          <meshBasicMaterial color={color} depthTest={false} />
        </mesh>
      </FrameTriad>
      <FrameTriad
        pose={frames.base}
        size={0.2}
        label={label("base")}
        labelStyle={styled}
        labelLine={labelLines?.base}
      >
        <mesh renderOrder={OVERLAY_RENDER_ORDER}>
          <boxGeometry args={[0.08, 0.08, 0.004]} />
          <meshBasicMaterial
            color={color}
            depthTest={false}
            transparent
            opacity={0.6}
          />
        </mesh>
      </FrameTriad>

      {showChains && (
        <>
          {/* nova_world → motion group world */}
          <ChainLine
            from={[0, 0, 0]}
            to={frames.motionGroupWorld.position}
            color={color}
            dashed
          />
          {/* motion group world → DH start: the mounting */}
          <ChainLine
            from={frames.motionGroupWorld.position}
            to={frames.dhStart.position}
            color={color}
          />
          {/* base plate → DH start: the kinematic chain offset */}
          <ChainLine
            from={frames.base.position}
            to={frames.dhStart.position}
            color={color}
            width={6}
          />
        </>
      )}
    </>
  )
}

function ChainLine({
  from,
  to,
  color,
  dashed = false,
  width = 2,
}: {
  from: readonly number[]
  to: readonly number[]
  color: string
  dashed?: boolean
  width?: number
}) {
  const start = new Vector3(from[0], from[1], from[2])
  const end = new Vector3(to[0], to[1], to[2])
  // A line without length draws nothing, and a dashed one warns
  if (start.distanceTo(end) < 1e-6) return null
  return (
    <Line
      points={[start, end]}
      color={color}
      lineWidth={width}
      dashed={dashed}
      dashSize={0.03}
      gapSize={0.02}
      depthTest={false}
      renderOrder={OVERLAY_RENDER_ORDER}
    />
  )
}

/** A flat ring about the frame's Z axis */
function FrameRing({ radius, color }: { radius: number; color: string }) {
  return (
    <mesh renderOrder={OVERLAY_RENDER_ORDER}>
      <ringGeometry args={[radius * 0.75, radius, 32]} />
      <meshBasicMaterial color={color} depthTest={false} side={DoubleSide} />
    </mesh>
  )
}

function CellTarget({
  target,
  color,
  onTargetChange,
  labelStyle,
}: {
  target: Pose
  color: string
  onTargetChange?: (target: Pose) => void
  labelStyle?: FrameLabelStyle
}) {
  const pose = inMetres(poseOf(target))
  const matrix = new Matrix4().makeTranslation(
    pose.position[0],
    pose.position[1],
    pose.position[2],
  )
  // The target's orientation stays; the drag moves it
  const orientationOnly: PlainPose = {
    position: [0, 0, 0],
    quaternion: pose.quaternion,
  }

  const marker = (
    <FrameTriad
      pose={orientationOnly}
      size={0.12}
      label={labelStyle ? "target" : undefined}
      labelStyle={labelStyle}
    >
      <mesh renderOrder={OVERLAY_RENDER_ORDER}>
        <sphereGeometry args={[0.018, 16, 16]} />
        <meshBasicMaterial color={color} depthTest={false} />
      </mesh>
    </FrameTriad>
  )

  if (!onTargetChange) {
    return (
      <group matrix={matrix} matrixAutoUpdate={false}>
        {marker}
      </group>
    )
  }

  return (
    <PivotControls
      matrix={matrix}
      autoTransform={false}
      disableRotations
      disableScaling
      depthTest={false}
      fixed
      scale={80}
      lineWidth={2}
      onDrag={(local) => {
        const position = new Vector3().setFromMatrixPosition(local)
        onTargetChange({
          position: [position.x * 1000, position.y * 1000, position.z * 1000],
          orientation: target.orientation,
        })
      }}
    >
      {marker}
    </PivotControls>
  )
}

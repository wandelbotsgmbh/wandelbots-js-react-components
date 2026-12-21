import Divider from "@mui/material/Divider"
import FormControlLabel from "@mui/material/FormControlLabel"
import InputAdornment from "@mui/material/InputAdornment"
import MenuItem from "@mui/material/MenuItem"
import Stack from "@mui/material/Stack"
import { useTheme } from "@mui/material/styles"
import Switch from "@mui/material/Switch"
import Typography from "@mui/material/Typography"
import type { Pose } from "@wandelbots/nova-js/v2"
import { AdornedSelect, AdornedTextField } from "@wandelbots/mui"
import { RobotCanvas } from "@wandelbots/wandelbots-js-react-components"
import { useEffect, useMemo, useRef, useState } from "react"
import { CellFramesScene } from "../../../src/components/cellFrames/CellFramesScene"
import { CellTargetCoordinates } from "../../../src/components/cellFrames/CellTargetCoordinates"
import type { CellMotionGroup } from "../../../src/components/cellFrames/cellMotionGroup"
import {
  MOUNTING_PRESETS,
  type MountingPreset,
  type MountingSettings,
  mountingPoseOf,
  presetMounting,
  type RobotSlot,
} from "../cellFrames/mountings"
import { type Reach, reachTarget } from "../cellFrames/reachTarget"
import {
  CELL_ROBOT_MODELS,
  type CellRobotModel,
  cellRobotModel,
} from "../cellFrames/robotModels"
import type { PlaygroundInstance } from "../instance"
import { ViewWithSidePanel } from "../scene"

/** A robot of the page: its model and how it is mounted */
type CellRobot = { model: string; mounting: MountingSettings }

// FANUC on the floor (kinematic chain offset 450 mm), a Stäubli on the
// ceiling (478 mm): their worlds move in opposite directions
const DEFAULT_ROBOTS: Record<RobotSlot, CellRobot> = {
  left: {
    model: "FANUC_ARC_Mate_100iD",
    mounting: presetMounting("left", "floor"),
  },
  right: {
    model: "STAUBLI_tx2_90",
    mounting: presetMounting("right", "ceiling"),
  },
}

// Taught in nova_world: 300 mm above the floor, the tool pointing down
const DEFAULT_TARGET: Pose = {
  position: [0, 0, 300],
  orientation: [Math.PI, 0, 0],
}

const SLOTS: RobotSlot[] = ["left", "right"]

/** A model file that does not load: the robot is drawn from its DH chain */
const NO_MODEL = "data:model/gltf-binary;base64,"

/**
 * Several motion groups in one cell (CellFramesScene, CellTargetCoordinates):
 * nova_world is one frame per cell, and each motion group's world sits where
 * its kinematic chain offset and mounting put it. Both robots reach one
 * target taught in nova_world, with a numeric inverse kinematics of their DH
 * chains in the browser. The robot models are static data: the page works
 * without an instance, and draws the models of the instance when it has one.
 */
export function CellFramesPage({
  instance,
}: {
  instance?: PlaygroundInstance
}) {
  const theme = useTheme()
  const [robots, setRobots] = useState(DEFAULT_ROBOTS)
  const [target, setTarget] = useState(DEFAULT_TARGET)
  const [showChains, setShowChains] = useState(true)
  const [showLabels, setShowLabels] = useState(true)

  const colors: Record<RobotSlot, string> = {
    left: theme.palette.primary.main,
    right: theme.palette.warning.main,
  }

  const left = useRobotReach(robots.left, target)
  const right = useRobotReach(robots.right, target)
  const reaches: Record<RobotSlot, Reach> = { left, right }

  const motionGroups: CellMotionGroup[] = SLOTS.map((slot) => {
    const robot = cellRobotModel(robots[slot].model)
    return {
      id: `${slot}-${robot.model}`,
      name: robot.name,
      color: colors[slot],
      robot: {
        modelFromController: robot.model,
        dhParameters: robot.dhParameters,
        inverseSolver: robot.inverseSolver,
        kinematicChainOffset: robot.kinematicChainOffset,
      },
      mounting: mountingPoseOf(robots[slot].mounting),
      joints: reaches[slot].joints,
    }
  })

  // The models of the instance. Without one, the model URL is a file that
  // does not load, and the library draws each robot from its DH parameters
  // instead (its fallback for a model that fails to load).
  const getModel = useMemo(
    () =>
      instance
        ? (model: string) => instance.getModel(model)
        : () => Promise.resolve(NO_MODEL),
    [instance],
  )

  const updateRobot = (slot: RobotSlot, robot: CellRobot) =>
    setRobots((current) => ({ ...current, [slot]: robot }))

  return (
    <ViewWithSidePanel
      view={
        <RobotCanvas orbitTarget={[0, 0, 0.6]}>
          <CellFramesScene
            motionGroups={motionGroups}
            target={target}
            onTargetChange={setTarget}
            showChains={showChains}
            showLabels={showLabels}
            getModel={getModel}
          />
        </RobotCanvas>
      }
      panel={
        <Stack gap={2} sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">
            nova_world is one frame per cell, fixed to the ground. Each robot's
            world moves with its kinematic chain offset and its mounting. Drag
            the target: both robots reach it.
          </Typography>

          <Stack gap={1}>
            <Typography variant="subtitle2">Target in nova_world</Typography>
            <PositionFields
              label="Target"
              position={target.position ?? [0, 0, 0]}
              onChange={(position) => setTarget({ ...target, position })}
            />
            <Typography variant="caption" color="text.secondary">
              The tool points down. The flange reaches the target.
            </Typography>
          </Stack>

          <CellTargetCoordinates
            target={target}
            motionGroups={motionGroups}
            outOfReach={motionGroups
              .filter((_, index) => !reaches[SLOTS[index] as RobotSlot].reached)
              .map((motionGroup) => motionGroup.id)}
          />

          {SLOTS.map((slot) => (
            <Stack key={slot} gap={2}>
              <Divider />
              <RobotSettings
                slot={slot}
                color={colors[slot]}
                robot={robots[slot]}
                onChange={(robot) => updateRobot(slot, robot)}
              />
            </Stack>
          ))}

          <Divider />
          <Stack>
            <FormControlLabel
              control={
                <Switch
                  checked={showChains}
                  onChange={(event) => setShowChains(event.target.checked)}
                />
              }
              label="Chains: nova_world → world → DH start, base → DH start"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={showLabels}
                  onChange={(event) => setShowLabels(event.target.checked)}
                />
              }
              label="Names of the frames"
            />
          </Stack>
        </Stack>
      }
    />
  )
}

/**
 * The joints with which a robot reaches the target. The last joints of the
 * same model are the seed, so that a dragged target moves it smoothly. A new
 * robot or mounting searches thoroughly.
 */
function useRobotReach(robot: CellRobot, target: Pose): Reach {
  const last = useRef<{ robot: CellRobot; joints: number[] } | null>(null)
  const reach = useMemo(
    () =>
      reachTarget(
        cellRobotModel(robot.model),
        mountingPoseOf(robot.mounting),
        target,
        {
          lastJoints:
            last.current?.robot.model === robot.model
              ? last.current.joints
              : undefined,
          thorough: last.current?.robot !== robot,
        },
      ),
    [robot, target],
  )
  useEffect(() => {
    last.current = { robot, joints: reach.joints }
  }, [robot, reach])
  return reach
}

function RobotSettings({
  slot,
  color,
  robot,
  onChange,
}: {
  slot: RobotSlot
  color: string
  robot: CellRobot
  onChange: (robot: CellRobot) => void
}) {
  const model: CellRobotModel = cellRobotModel(robot.model)
  const offset = model.kinematicChainOffset?.position
  const { mounting } = robot

  return (
    <Stack gap={1.5} sx={{ pl: 1.5, borderLeft: 3, borderColor: color }}>
      <AdornedSelect
        adornedSize="small"
        value={robot.model}
        renderValue={(value) => cellRobotModel(String(value)).name}
        onChange={(event) =>
          onChange({ ...robot, model: String(event.target.value) })
        }
        inputProps={{ "aria-label": `Robot ${slot}` }}
      >
        {CELL_ROBOT_MODELS.map((entry) => (
          <MenuItem key={entry.model} value={entry.model}>
            {entry.name}
          </MenuItem>
        ))}
      </AdornedSelect>
      <Typography variant="body2" color="text.secondary">
        Kinematic chain offset (from the model):{" "}
        {offset ? `[${offset.join(", ")}] mm` : "none"}
      </Typography>
      <AdornedSelect
        adornedSize="small"
        value={mounting.preset}
        renderValue={(value) =>
          `Mounting: ${MOUNTING_PRESETS.find((preset) => preset.id === value)?.name ?? value}`
        }
        onChange={(event) =>
          onChange({
            ...robot,
            mounting: presetMounting(
              slot,
              event.target.value as MountingPreset,
            ),
          })
        }
        inputProps={{ "aria-label": `Mounting ${slot}` }}
      >
        {MOUNTING_PRESETS.map((preset) => (
          <MenuItem key={preset.id} value={preset.id}>
            {preset.name}
          </MenuItem>
        ))}
      </AdornedSelect>
      <PositionFields
        label={`Base ${slot}`}
        position={mounting.position}
        onChange={(position) =>
          onChange({
            ...robot,
            mounting: {
              ...mounting,
              position: position as [number, number, number],
            },
          })
        }
      />
      <NumberField
        label="Turn about Z"
        unit="°"
        value={mounting.yaw}
        onChange={(yaw) =>
          onChange({ ...robot, mounting: { ...mounting, yaw } })
        }
      />
    </Stack>
  )
}

function PositionFields({
  label,
  position,
  onChange,
}: {
  label: string
  position: number[]
  onChange: (position: number[]) => void
}) {
  return (
    <Stack direction="row" gap={1}>
      {(["X", "Y", "Z"] as const).map((axis, index) => (
        <NumberField
          key={axis}
          label={axis}
          ariaLabel={`${label} ${axis}`}
          unit="mm"
          value={position[index] ?? 0}
          onChange={(value) =>
            onChange(
              [0, 1, 2].map((i) => (i === index ? value : (position[i] ?? 0))),
            )
          }
        />
      ))}
    </Stack>
  )
}

/** A number field that keeps what is typed until it is a number */
function NumberField({
  label,
  ariaLabel,
  unit,
  value,
  onChange,
}: {
  label: string
  ariaLabel?: string
  unit: string
  value: number
  onChange: (value: number) => void
}) {
  const shown = String(Math.round(value * 10) / 10)
  const [draft, setDraft] = useState(shown)
  // A drag of the target changes the value from outside
  useEffect(() => setDraft(shown), [shown])

  return (
    <AdornedTextField
      adornedSize="small"
      label={label}
      value={draft}
      slotProps={{
        input: {
          endAdornment: <InputAdornment position="end">{unit}</InputAdornment>,
        },
        htmlInput: { inputMode: "decimal", "aria-label": ariaLabel ?? label },
      }}
      onChange={(event) => {
        setDraft(event.target.value)
        const parsed = Number.parseFloat(event.target.value)
        if (Number.isFinite(parsed)) onChange(parsed)
      }}
      fullWidth
    />
  )
}

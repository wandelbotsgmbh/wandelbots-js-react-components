import IconButton from "@mui/material/IconButton"
import Stack from "@mui/material/Stack"
import type { SxProps, Theme } from "@mui/material/styles"
import Tab from "@mui/material/Tab"
import Tabs from "@mui/material/Tabs"
import Typography from "@mui/material/Typography"
import { CloseFilled } from "@wandelbots/icons/CloseFilled"
import { type RefObject, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Quaternion } from "three"
import { externalizeComponent } from "../../externalizeComponent"
import type { JogAxis, JogDirection, JogHandle } from "../jogging/jogHandle"
import { type CartesianJogSettings, CartesianJogTab } from "./CartesianJogTab"
import { JogDisabledReason } from "./JogDisabledReason"
import { JointJogTab } from "./JointJogTab"
import { MoveToTab } from "./MoveToTab"
import {
  DEFAULT_ORIENTATION_FORMAT,
  type OrientationFormat,
} from "../currentPoseBar/orientationFormat"
import type {
  JogMotion,
  RobotControlAngleUnit,
  RobotControlPose,
  RobotControlSelect,
  RobotControlTarget,
} from "./robotControlTypes"

// The data types of the panel live on their own, so that the parts which
// need only them (the pose bar) do not load the panel
export type {
  JogMotion,
  RobotControlAngleUnit,
  RobotControlJointTarget,
  RobotControlOption,
  RobotControlPose,
  RobotControlSelect,
  RobotControlTarget,
} from "./robotControlTypes"

/** A tab of the panel */
export type RobotControlTab = JogMotion | "joint" | "moveTo"

/** Jogging while a control is held, or one step per press */
export type RobotControlJogMode = "continuous" | "increment"

/**
 * A jog velocity and its range, in NOVA's units: mm/s to translate, rad/s
 * to rotate. The panel shows mm/s and °/s.
 */
export type RobotControlVelocity = { value: number; min: number; max: number }

/** Jogging one step per press: what the app needs for the Increment mode */
export type RobotControlIncrements = {
  /**
   * The step sizes to choose from, in NOVA's units: mm to translate, rad to
   * rotate. The panel shows mm and degrees, and starts with the first.
   */
  steps: Record<JogMotion, number[]>
  /** A control was pressed: jog one step of `distance` */
  onStep: (
    motion: JogMotion,
    axis: JogAxis,
    direction: JogDirection,
    distance: number,
  ) => void
  /**
   * The step that runs now: its control shows as pressed, and the jog
   * controls, the joint sliders and the TCP select are off until it is
   * over, as only one step runs at a time
   */
  running?: JogHandle | null
  /**
   * The panel goes away while a step runs (`running`): stop it if the panel
   * started it (`onStep`), as a held jog stops when its control goes away.
   * Not when the tab changes: a step goes on there. Without it, the step
   * runs to its end.
   */
  onStepStop?: () => void
  /**
   * The chosen step size of a motion, one of its `steps`. Without it, the
   * panel keeps its own choice (the first step to start with).
   */
  step?: Partial<Record<JogMotion, number>>
  /** A step size was chosen in the panel */
  onStepChange?: (motion: JogMotion, distance: number) => void
}

/** One joint of the Joint tab, in NOVA's units: rad, or mm for a linear axis */
export type RobotControlJoint = {
  /** Its live position */
  value: number
  /** Its lower limit: see `JoggingJointSlider` for a joint without limits */
  min?: number
  /** Its upper limit */
  max?: number
  /** What it is, e.g. "Base", shown after its label (J1, J2, …) */
  name?: string
}

/** The Joint tab: what the app gives to jog joint by joint */
export type RobotControlJoints = {
  /** The joints in order: the panel labels them J1, J2, … */
  joints: RobotControlJoint[]
  /** The joints are linear axes, in mm and mm/s. Defaults to revolute joints. */
  linear?: boolean
  /** The velocity of a joint jog: rad/s, or mm/s for linear axes */
  velocity: RobotControlVelocity
  onVelocityChange: (value: number) => void
  /**
   * A joint's knob was dragged: jog joint `index` (from 0) in `direction`
   * until `onJogStop`. As with `JoggingJointSlider`, one drag can bring
   * several starts and stops, always in turn; when the goal passes the
   * joint, `onJogStop` and the `onJogStart` of the other way come in the
   * same event. One joint jogs at a time.
   */
  onJogStart: (index: number, direction: JogDirection) => void
  /** The joint must stop: it got to its goal, or its slider was let go */
  onJogStop: () => void
}

/**
 * Where the move to the typed pose is, as RobotPad's trajectory: "planning"
 * the move, "planned" and loaded so that the button can start it, "moving",
 * "stopping" after the release, or "idle" (no plan)
 */
export type RobotControlMoveState =
  | "idle"
  | "planning"
  | "planned"
  | "moving"
  | "stopping"

/**
 * The Move to tab: what the app gives to move the robot to a typed target.
 * Move to fills the field with the TCP's current pose once, and Use current
 * pose fills it in again; the field does not follow the robot. Once typing
 * pauses for 500 ms, or at once on Enter, what is typed becomes the target:
 * a pose of the TCP as `(x, y, z, rx, ry, rz)`, or, with
 * `getCurrentJoints`, joint values as `[j1, …, jn]`. The Move to button,
 * held for 200 ms, starts the move to the target the field shows; let go,
 * it pauses it. The field keeps the typed target after the move.
 *
 * A robot that takes no TCP poses (the panel's `cartesian` is false: a
 * linear axis, a turntable) moves to joint values only: the field shows its
 * joints, and reads numbers without brackets as joint values.
 */
export type RobotControlMoveTo = {
  /**
   * The TCP's pose now, relative to the chosen `frame`. A function, read
   * when the field is filled in, and every animation frame while Move to
   * waits at the target: the pose changes too fast for a prop.
   */
  getCurrentPose: () => RobotControlPose | null
  /**
   * The joints' positions now, in rad, or in mm for a linear axis. A
   * function, as `getCurrentPose`. With it, the field also takes joint
   * values as a target, as many as it returns. Without it, TCP poses only.
   */
  getCurrentJoints?: () => number[] | null
  /** The frame the typed pose is relative to (the "Frame" select). Without it, no select. */
  frame?: RobotControlSelect
  /**
   * What was typed became the target: plan the move to it and load it, so
   * that the button can start it at once. It comes again for the same text
   * on Enter, and after the TCP or the frame changed, as the numbers are then
   * another pose. Joint values come only with `getCurrentJoints`. null: no
   * target (Use current pose, text that is no pose, or another tab was
   * chosen): drop the plan. A held move gets its `onMoveStop` first.
   */
  onTargetChange: (target: RobotControlTarget | null) => void
  /** Where the move is: the button waits, says Moving… or Stopping… */
  state: RobotControlMoveState
  /**
   * Counts how often the user chose another move in the app instead, e.g. a
   * saved pose. When it goes up, a text typed before that is no longer sent
   * once typing pauses: the choice made last wins. The field says that the
   * move is not planned, and Enter sends it. Leave it out if nothing else
   * plans moves.
   */
  handOvers?: number
  /** Why the robot cannot move to the target, e.g. it is out of reach */
  error?: string | null
  /**
   * Why the robot may not move now, whatever the target, e.g. it is not
   * activated. The field says so with a target and also while one is typed,
   * and Move to stays off. Typing stays possible, since it moves nothing: a
   * typed target still comes (`onTargetChange`), to plan once the robot may
   * move.
   */
  notMoveableReason?: string | null
  /**
   * The button was held 200 ms while the move was "planned": start it.
   * `target` is the one that the field shows.
   */
  onMoveStart: (target: RobotControlTarget) => void
  /**
   * The button was let go after a start, or the hold ended otherwise (e.g.
   * another tab, or a keystroke in the field): pause the move
   */
  onMoveStop: () => void
}

/**
 * Props of {@link RobotControlPanel}
 */
export type RobotControlPanelProps = {
  /** Shows a close button in the header that calls this */
  onClose?: () => void
  /**
   * Disables every control: nothing may move and no setting may change. The
   * app's lock, e.g. while a program runs.
   */
  disabled?: boolean
  /**
   * Disables the jogging of the Translate, Rotate and Joint tabs, e.g. while
   * the robot is not activated or a trajectory moves it: the gizmo, the
   * buttons and the joint sliders, and the TCP select (also on Move to),
   * whose change needs the jogging connection as a jog does. The settings
   * that move nothing stay usable, so the user can prepare them: the frame
   * to jog along, Continuous or Increment, the step size and the velocity.
   * Move to's target and button stay usable too: a move of its own must not
   * end because the app locks jogging while it runs.
   */
  jogDisabled?: boolean
  /**
   * Why jogging is off, in the user's language, e.g. "The robot must be
   * activated first". The Translate and Rotate tabs show it in place of
   * their hint of how to jog, the Joint tab under its joints. The panel
   * shows it whenever it is given: give it while `jogDisabled` (or
   * `disabled`) is set for that reason.
   */
  jogDisabledReason?: string
  /**
   * Shows a Try again button under `jogDisabledReason`, for a reason that
   * the user can end: e.g. another client held the jogging connection. The
   * app then drops the reason and lets jogging be tried again.
   */
  onJogRetry?: () => void
  /**
   * The robot can jog its TCP along axes: the Translate and Rotate tabs.
   * False for a motion group without an inverse solver, e.g. a linear axis
   * or a turntable (see `RobotJogging.canJogCartesian`). Defaults to true.
   */
  cartesian?: boolean
  /** The tab to show. Without it, the panel keeps its own tab. */
  tab?: RobotControlTab
  /** A tab was chosen in the panel */
  onTabChange?: (tab: RobotControlTab) => void
  /** The jog mode. Without it, the panel keeps its own mode. */
  jogMode?: RobotControlJogMode
  /** A jog mode was chosen in the panel */
  onJogModeChange?: (mode: RobotControlJogMode) => void
  /**
   * The unit the Joint tab shows revolute joints and their velocity in.
   * Without it, the panel keeps its own (deg).
   */
  angleUnit?: RobotControlAngleUnit
  /** An angle unit was chosen in the Joint tab */
  onAngleUnitChange?: (unit: RobotControlAngleUnit) => void
  /**
   * How Move to shows and reads the orientation of a pose, if the app keeps
   * it, e.g. as one setting with `CurrentPoseBar`. Without it, the panel
   * keeps its own (a rotation vector in rad).
   */
  orientationFormat?: OrientationFormat
  /** An orientation format was chosen in the Move to tab */
  onOrientationFormatChange?: (format: OrientationFormat) => void
  /** The TCP to jog. Without it, the panel has no TCP select. */
  tcp?: RobotControlSelect
  /**
   * The frame the TCP jogs relative to ("Move relative to"), e.g. a
   * coordinate system or the selected TCP. Without it, no select.
   */
  jogFrame?: RobotControlSelect
  /** The velocity of each motion: see {@link RobotControlVelocity} */
  velocity: Record<JogMotion, RobotControlVelocity>
  /** The velocity of a motion was changed, in NOVA's units */
  onVelocityChange: (motion: JogMotion, value: number) => void
  /**
   * A jog control was pressed: jog along `axis` (or about it, to rotate)
   * until `onJogStop`
   */
  onJogStart: (
    motion: JogMotion,
    axis: JogAxis,
    direction: JogDirection,
  ) => void
  /**
   * The jog must stop: its control was let go, or the tab, the mode or the
   * view changed while it was held
   */
  onJogStop: () => void
  /**
   * The Increment mode, one step per press. Without it, the panel has no
   * Continuous/Increment toggle and jogs while a control is held.
   */
  increments?: RobotControlIncrements
  /**
   * NOVA's axes as the app's 3D view sees them, from a
   * `JoggingGizmoOrientation` in its scene: see `JoggingGizmo`. Without it,
   * the panel jogs with buttons and offers no gizmo.
   */
  gizmoOrientation?: RefObject<Quaternion | null>
  /** The orientation of the frame the gizmo jogs along: see `JoggingGizmo` */
  gizmoFrameQuaternion?: Quaternion | (() => Quaternion)
  /** The Joint tab. Without it, the panel has none. */
  joints?: RobotControlJoints
  /**
   * The Move to tab. Without it, the panel has none. It shows the velocity
   * of the move to its target: the translation velocity
   * (`velocity.translate`) for a pose of the TCP, and for joint values the
   * velocity of the Joint tab (`joints.velocity`), or without that tab the
   * rotation velocity (`velocity.rotate`).
   */
  moveTo?: RobotControlMoveTo
  /** Styles of the panel's box, e.g. its width */
  sx?: SxProps<Theme>
}

/**
 * The Robot control panel of the design: a header, the tabs Translate and
 * Rotate, and in them the frame to jog along and the TCP, the gizmo or the
 * buttons, Continuous or Increment, the step size and the velocity;
 * the tab Joint, with a slider per joint and the joint velocity; and the tab
 * Move to, with a target (a pose of the TCP, or joint values) and a button
 * to hold to move there.
 *
 * It moves nothing itself: the app gets the presses (`onJogStart`,
 * `onJogStop`, `increments.onStep`) and keeps the velocity and the selects
 * in its own store. The panel keeps the rest: the tab, the mode, the step
 * size and whether it shows the gizmo or the buttons.
 */
export const RobotControlPanel = externalizeComponent(
  ({
    onClose,
    sx,
    joints,
    moveTo,
    jogDisabled = false,
    jogDisabledReason,
    onJogRetry,
    cartesian = true,
    tab: appTab,
    onTabChange,
    jogMode,
    onJogModeChange,
    angleUnit: appAngleUnit,
    onAngleUnitChange,
    orientationFormat: appOrientationFormat,
    onOrientationFormatChange,
    ...props
  }: RobotControlPanelProps) => {
    const { t } = useTranslation()
    const disabled = props.disabled ?? false
    // The panel's own tab, mode and step size: those the app does not give
    const [ownTab, setOwnTab] = useState<RobotControlTab>("translate")
    const [ownAngleUnit, setOwnAngleUnit] =
      useState<RobotControlAngleUnit>("deg")
    const angleUnit = appAngleUnit ?? ownAngleUnit
    const [ownOrientationFormat, setOwnOrientationFormat] = useState(
      DEFAULT_ORIENTATION_FORMAT,
    )
    const [ownSettings, setOwnSettings] = useState<CartesianJogSettings>({
      mode: "continuous",
      view: "gizmo",
      step: { translate: 0, rotate: 0 },
    })
    // The tabs of what the robot can do and the app gives
    const tabs: RobotControlTab[] = [
      ...(cartesian ? (["translate", "rotate"] as const) : []),
      ...(joints ? (["joint"] as const) : []),
      ...(moveTo ? (["moveTo"] as const) : []),
    ]
    const chosenTab = appTab ?? ownTab
    // A tab that is not there gives way to the first one
    const tab: RobotControlTab | undefined = tabs.includes(chosenTab)
      ? chosenTab
      : tabs[0]
    const settings = withAppSettings(ownSettings, jogMode, props.increments)
    const title = t("RobotControl.Title.ti")
    // The same on every jog tab; each tab puts it where it fits
    const jogDisabledNotice = jogDisabledReason ? (
      <JogDisabledReason
        text={jogDisabledReason}
        onRetry={onJogRetry}
        disabled={disabled}
      />
    ) : undefined

    // A step that runs when the panel goes away gets its stop, as a held
    // jog does when its control goes away; the tabs come and go, the step
    // goes on
    const increments = useRef(props.increments)
    increments.current = props.increments
    useEffect(
      () => () => {
        if (increments.current?.running) increments.current.onStepStop?.()
      },
      [],
    )

    function changeTab(next: RobotControlTab) {
      setOwnTab(next)
      onTabChange?.(next)
    }

    function changeSettings(next: CartesianJogSettings) {
      setOwnSettings(next)
      if (next.mode !== settings.mode) onJogModeChange?.(next.mode)
      for (const motion of ["translate", "rotate"] as const) {
        const distance = props.increments?.steps[motion][next.step[motion]]
        if (
          next.step[motion] !== settings.step[motion] &&
          distance !== undefined
        ) {
          props.increments?.onStepChange?.(motion, distance)
        }
      }
    }

    return (
      <Stack
        data-testid="robot-control-panel"
        sx={[
          (theme) => ({
            minHeight: 0,
            overflow: "hidden",
            borderRadius: "16px",
            background: theme.palette.backgroundPaperElevation?.[2],
          }),
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 12px 8px",
          }}
        >
          <Typography
            component="h2"
            color="text.primary"
            sx={{ fontSize: "16px" }}
          >
            {title}
          </Typography>
          {onClose && (
            <IconButton
              aria-label={t("RobotControl.Close.bt")}
              onClick={onClose}
              size="small"
            >
              <CloseFilled />
            </IconButton>
          )}
        </Stack>

        <Tabs
          value={tab ?? false}
          onChange={(_event, next: RobotControlTab) => changeTab(next)}
          aria-label={title}
          // The panel can get narrower than its tabs: scroll rather than
          // cut the last one off
          variant="scrollable"
          scrollButtons={false}
          sx={{
            marginX: "10px",
            borderBottom: 1,
            borderColor: "divider",
            // The theme gives tabs a background of their own; here they sit
            // on the panel
            background: "transparent",
            // TODO: switch to the design system's tabs as soon as
            // @wandelbots/mui ships them (nova-design-system PR #164), and
            // drop the tab styles here. Until then the underline is as wide
            // as the label: clipped by the tabs' 12 px padding.
            "& .MuiTabs-indicator": { clipPath: "inset(0 12px)" },
          }}
        >
          {cartesian && (
            <Tab
              value="translate"
              label={t("RobotControl.Tab.Translate.bt")}
              sx={{ minWidth: 0, paddingX: "12px", textTransform: "none" }}
            />
          )}
          {cartesian && (
            <Tab
              value="rotate"
              label={t("RobotControl.Tab.Rotate.bt")}
              sx={{ minWidth: 0, paddingX: "12px", textTransform: "none" }}
            />
          )}
          {joints && (
            <Tab
              value="joint"
              label={t("RobotControl.Tab.Joint.bt")}
              sx={{ minWidth: 0, paddingX: "12px", textTransform: "none" }}
            />
          )}
          {moveTo && (
            <Tab
              value="moveTo"
              label={t("RobotControl.Tab.MoveTo.bt")}
              sx={{ minWidth: 0, paddingX: "12px", textTransform: "none" }}
            />
          )}
        </Tabs>

        <Stack sx={{ flexGrow: 1, overflowY: "auto", overflowX: "hidden" }}>
          {tab === "joint" && joints ? (
            <JointJogTab
              joints={joints}
              angleUnit={angleUnit}
              onAngleUnitChange={(unit) => {
                setOwnAngleUnit(unit)
                onAngleUnitChange?.(unit)
              }}
              disabled={disabled}
              // One step runs at a time, also when the tab changes: a joint
              // jog waits for it, as the jog controls of the other tabs do
              jogDisabled={jogDisabled || Boolean(props.increments?.running)}
              disabledReason={jogDisabledNotice}
            />
          ) : tab === "moveTo" && moveTo ? (
            <MoveToTab
              moveTo={moveTo}
              tcp={props.tcp}
              cartesian={cartesian}
              orientationFormat={appOrientationFormat ?? ownOrientationFormat}
              onOrientationFormatChange={(format) => {
                setOwnOrientationFormat(format)
                onOrientationFormatChange?.(format)
              }}
              velocity={props.velocity.translate}
              onVelocityChange={(value) =>
                props.onVelocityChange("translate", value)
              }
              linear={joints?.linear ?? false}
              // Joint values move with the velocity of the Joint tab
              jointVelocity={
                joints
                  ? {
                      velocity: joints.velocity,
                      onChange: joints.onVelocityChange,
                    }
                  : {
                      velocity: props.velocity.rotate,
                      onChange: (value) =>
                        props.onVelocityChange("rotate", value),
                    }
              }
              disabled={disabled}
              jogDisabled={jogDisabled}
            />
          ) : tab === "translate" || tab === "rotate" ? (
            <CartesianJogTab
              {...props}
              disabled={disabled}
              jogDisabled={jogDisabled}
              jogDisabledReason={jogDisabledNotice}
              motion={tab}
              settings={settings}
              onSettingsChange={changeSettings}
            />
          ) : null}
        </Stack>
      </Stack>
    )
  },
)

/**
 * The jog settings as shown: the panel's own, with the jog mode and the
 * step sizes the app gives instead, where it gives them
 */
function withAppSettings(
  own: CartesianJogSettings,
  jogMode: RobotControlJogMode | undefined,
  increments: RobotControlIncrements | undefined,
): CartesianJogSettings {
  const stepIndex = (motion: JogMotion) => {
    const distance = increments?.step?.[motion]
    if (distance === undefined) return own.step[motion]
    const index = increments?.steps[motion].findIndex(
      (step) => Math.abs(step - distance) <= 1e-9 * Math.max(1, Math.abs(step)),
    )
    return index === undefined || index < 0 ? own.step[motion] : index
  }
  return {
    ...own,
    mode: jogMode ?? own.mode,
    step: { translate: stepIndex("translate"), rotate: stepIndex("rotate") },
  }
}

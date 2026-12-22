import Button, { buttonClasses } from "@mui/material/Button"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { parseEulerConvention } from "../currentPoseBar/orientation"
import { OrientationFormatButton } from "../currentPoseBar/OrientationFormatButton"
import type { OrientationFormat } from "../currentPoseBar/orientationFormat"
import { isAtJoints, isAtPose } from "./atPose"
import { HoldToMoveButton } from "./HoldToMoveButton"
import UseCurrentPoseIcon from "./icons/use-current-pose.svg"
import { PanelSelect } from "./PanelSelect"
import { PoseField } from "./PoseField"
import { jointsToText, parseTargetText, poseToText } from "./poseText"
import type {
  RobotControlJointTarget,
  RobotControlMoveTo,
  RobotControlPose,
  RobotControlSelect,
  RobotControlTarget,
  RobotControlVelocity,
} from "./RobotControlPanel"
import { Section } from "./Section"
import { useEveryFrame } from "./useEveryFrame"
import { VelocityRow } from "./VelocityRow"

/** The pause in typing after which the tab plans what is typed */
const CHECK_AFTER_MS = 500

type MoveToTabProps = {
  moveTo: RobotControlMoveTo
  tcp?: RobotControlSelect
  /** The robot takes poses of the TCP: else it moves to joint values only */
  cartesian: boolean
  /** How the field shows and reads the orientation of a pose */
  orientationFormat: OrientationFormat
  onOrientationFormatChange: (format: OrientationFormat) => void
  /** The joints are linear axes, in mm and mm/s */
  linear: boolean
  /** The velocity of a move to a pose of the TCP, in mm/s */
  velocity: RobotControlVelocity
  onVelocityChange: (value: number) => void
  /** The velocity of a move to joint values: rad/s, or mm/s for linear axes */
  jointVelocity: {
    velocity: RobotControlVelocity
    onChange: (value: number) => void
  }
  disabled: boolean
  /**
   * Turns off the TCP select: its change needs the jogging connection, as
   * on the jog tabs (`jogDisabled` of the panel)
   */
  jogDisabled: boolean
}

/** A target sent to the app, and the text it was typed as */
type Target = { target: RobotControlTarget; text: string }

const isJointTarget = (
  target: RobotControlTarget,
): target is RobotControlJointTarget => "joints" in target

/** The label of the field for a pose: what its numbers are, in which unit */
function usePoseLabel({
  type,
  angleUnit,
  eulerConvention,
}: OrientationFormat): string {
  const { t } = useTranslation()
  const unit = angleUnit === "deg" ? "°" : "rad"
  if (type === "quaternion") {
    return t("RobotControl.MoveTo.Coordinates.Quaternion.lb")
  }
  if (type === "rotationVector") {
    return t("RobotControl.MoveTo.Coordinates.RotationVector.lb", { unit })
  }
  const { intrinsic, axes } = parseEulerConvention(eulerConvention)
  return t(
    intrinsic
      ? "RobotControl.MoveTo.Coordinates.EulerIntrinsic.lb"
      : "RobotControl.MoveTo.Coordinates.EulerExtrinsic.lb",
    { axes: axes.join(""), unit },
  )
}

/**
 * The Move to tab: the TCP, the target and the frame it is relative to,
 * the velocity, and the Move to button.
 *
 * The field is a plain input. Move to fills it with the TCP's current pose
 * once, and it does not follow the robot after that; Use current pose
 * fills it in again. Once typing pauses for 500 ms, or at once on Enter,
 * the tab sends what is typed to the app to plan, as typed: the text stays
 * the user's. The Move to button is off from the first keystroke until the
 * text it shows is the target the app has, and it moves to that target
 * only. Enter plans the text again, e.g. after the app could not plan it,
 * or dropped its plan. Another TCP or frame makes the typed numbers a
 * different pose: the tab plans them again. Another tab drops the target.
 * When another flow of the app takes over (`handOvers`), a text typed
 * before that is planned only on Enter.
 *
 * The target is a pose of the TCP, or joint values in square brackets,
 * which RobotPad's field took on its Joint tab. A robot that takes no TCP
 * poses (`cartesian` is false) shows its joints and moves to joint values
 * only. The velocity is the one of the move to the target: the joint
 * velocity for joint values.
 *
 * The orientation of a pose is in the format chosen with the gear, or in
 * the pose bar. Another format shows the same pose in other numbers: the
 * target stays, and nothing is planned again. Joint values have no format.
 */
export function MoveToTab({
  moveTo,
  tcp,
  cartesian,
  orientationFormat: format,
  onOrientationFormatChange,
  linear,
  velocity,
  onVelocityChange,
  jointVelocity,
  disabled,
  jogDisabled,
}: MoveToTabProps) {
  const { t } = useTranslation()
  const poseLabel = usePoseLabel(format)

  function currentText() {
    if (!cartesian) {
      const joints = moveTo.getCurrentJoints?.()
      return joints ? jointsToText(joints) : ""
    }
    const current = moveTo.getCurrentPose()
    return current ? poseToText(current, { format }) : ""
  }

  const [text, setText] = useState(currentText)
  // Nothing typed since the field was filled with the current pose
  const [pristine, setPristine] = useState(true)
  const [submitted, setSubmitted] = useState<Target | null>(null)
  // Typing has yet to pause: the text is not checked yet
  const [pending, setPending] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The typed pose after a change of the format, and its text in the new
  // one: the text is rounded, the pose is not
  const [reformatted, setReformatted] = useState<{
    pose: RobotControlPose
    text: string
  } | null>(null)

  /** The target that `typed` is, or null if it is none */
  function targetOf(typed: string, typedFormat = format) {
    if (reformatted?.text === typed) return reformatted.pose
    return parseTargetText(typed, {
      poses: cartesian,
      jointCount: moveTo.getCurrentJoints?.()?.length ?? null,
      format: typedFormat,
    })
  }

  // Opened before the app had a pose, the field fills in once it has one
  const firstPose = useEveryFrame(currentText, pristine && text === "")
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new pose only
  useEffect(() => {
    if (pristine && text === "" && firstPose !== "") setText(firstPose)
  }, [firstPose])

  const parsed = targetOf(text)
  // Why the robot cannot move to the target: it may not move at all, or
  // the app's reason for this target
  const targetError = moveTo.notMoveableReason || moveTo.error || null
  // The field shows the target the app has: the button moves to no pose
  // the field does not show
  const showsTarget = submitted !== null && submitted.text === text && !pending
  const ready = showsTarget && !targetError
  const atPose =
    useEveryFrame(
      () =>
        submitted !== null &&
        (isJointTarget(submitted.target)
          ? isAtJoints(
              moveTo.getCurrentJoints?.() ?? null,
              submitted.target.joints,
            )
          : isAtPose(moveTo.getCurrentPose(), submitted.target)),
      ready,
    ) && ready
  // The move that the velocity is of: to the target, else to what the
  // field takes without brackets
  const movesJoints = submitted ? isJointTarget(submitted.target) : !cartesian

  // The app planned the target, or was about to, and has no plan now: it
  // dropped it, e.g. for another move (RobotPad: a saved pose takes the
  // trajectory), or the robot got there. The tab keeps its target, so it
  // says so, and Enter plans it again. Not at the target: there is no move
  // to plan.
  const planSeen = useRef(false)
  if (submitted === null) planSeen.current = false
  else if (moveTo.state !== "idle") planSeen.current = true
  const planDropped =
    ready && planSeen.current && moveTo.state === "idle" && !atPose

  // Ends a held move: before the target goes, so the app pauses the move
  // while it still has it
  const stopHold = useRef<(() => void) | null>(null)

  // The typed pose is relative to the TCP and the frame: another one makes
  // the same numbers a different pose
  const frameKey = [tcp?.value, moveTo.frame?.value].join("\u0000")
  // The TCP and the frame that the target was sent for
  const submittedFrame = useRef(frameKey)

  function submit(target: RobotControlTarget, typed: string) {
    stopHold.current?.()
    // The plan of a new target is yet to come
    if (submitted?.text !== typed) planSeen.current = false
    submittedFrame.current = frameKey
    setSubmitted({ target, text: typed })
    moveTo.onTargetChange(target)
  }

  function drop() {
    stopHold.current?.()
    if (!submitted) return
    setSubmitted(null)
    moveTo.onTargetChange(null)
  }

  function cancelCheck() {
    clearTimeout(timer.current)
    timer.current = undefined
    setPending(false)
  }

  /**
   * Plans `typed`, or drops the target if it is no pose. A text the app
   * has as its target already is planned again only when `force`d, or for
   * another TCP or frame.
   */
  function check(typed: string, force: boolean) {
    cancelCheck()
    if (disabled) return
    const target = targetOf(typed)
    if (target === null) drop()
    else if (
      force ||
      submitted?.text !== typed ||
      submittedFrame.current !== frameKey
    ) {
      submit(target, typed)
    }
  }
  // The pause ends after renders: it checks with what they gave
  const checkLatest = useRef(check)
  checkLatest.current = check

  function type(typed: string) {
    if (disabled) return
    // The button no longer shows the target: a held move ends
    stopHold.current?.()
    setText(typed)
    setPristine(false)
    checkSoon(typed)
  }

  /** Checks `typed` once typing pauses */
  function checkSoon(typed: string) {
    setPending(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(
      () => checkLatest.current(typed, false),
      CHECK_AFTER_MS,
    )
  }

  function fillCurrentPose() {
    cancelCheck()
    drop()
    setReformatted(null)
    setText(currentText())
    setPristine(true)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new TCP or frame only
  useEffect(() => {
    // A pending check plans in the new frame
    if (pending) return
    if (showsTarget && submitted) submit(submitted.target, submitted.text)
    else if (pristine) setText(currentText())
  }, [frameKey])

  // Another orientation format: the same pose in other numbers, before the
  // field shows the old ones under the new label
  const textFormat = useRef(format)
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new format only
  useLayoutEffect(() => {
    const before = textFormat.current
    textFormat.current = format
    if (before === format) return
    if (pristine) {
      setText(currentText())
      return
    }

    const target = targetOf(text, before)
    if (target === null) {
      // It may be a pose in the new format, e.g. a pasted quaternion
      if (!pending) check(text, false)
      return
    }
    if (isJointTarget(target)) return

    // The position keeps the digits that were typed
    const next = poseToText(target, { format, positionPrecision: 10 })
    setReformatted({ pose: target, text: next })
    setText(next)
    if (showsTarget) setSubmitted({ target, text: next })
    if (pending) checkSoon(next)
  }, [format.type, format.angleUnit, format.eulerConvention])

  // Another flow took over: the newer choice, so a text typed before it is
  // not planned once the pause ends. A typed pose stays as a target whose
  // plan was dropped: the field says that Enter plans it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a hand-over only
  useEffect(() => {
    if (!pending) return
    cancelCheck()
    if (parsed === null) return
    planSeen.current = true
    submittedFrame.current = frameKey
    setSubmitted({ target: parsed, text })
  }, [moveTo.handOvers])

  // Another tab: the plan is of no use there
  const latest = useRef({ submitted, onTargetChange: moveTo.onTargetChange })
  latest.current = { submitted, onTargetChange: moveTo.onTargetChange }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      // This cleanup runs before the button's: end its hold first
      stopHold.current?.()
      if (latest.current.submitted) latest.current.onTargetChange(null)
    },
    [],
  )

  // Nothing of the current pose the field was filled with. While typing:
  // why the robot may not move, which no typing changes; once typing
  // paused, what is wrong with the text. The reason for the target is not
  // one for another pose typed after it.
  const error = pristine
    ? null
    : pending
      ? moveTo.notMoveableReason || null
      : parsed === null
        ? t("RobotControl.MoveTo.InvalidPose.lb")
        : showsTarget
          ? (targetError ??
            (planDropped ? t("RobotControl.MoveTo.PlanDropped.lb") : null))
          : moveTo.notMoveableReason || null

  return (
    <Section>
      {tcp && (
        <PanelSelect
          label={t("RobotControl.Tcp.lb")}
          {...tcp}
          disabled={disabled || jogDisabled}
        />
      )}

      <Stack
        direction="row"
        sx={{
          gap: "8px",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" sx={{ gap: "16px", alignItems: "center" }}>
          {/* A heading under the panel's title, so smaller than it */}
          <Typography component="h3" variant="subtitle2" color="text.primary">
            {t("RobotControl.MoveTo.TargetPose.lb")}
          </Typography>
          {cartesian && (
            <OrientationFormatButton
              label={t("RobotControl.MoveTo.OrientationFormat.bt")}
              tooltip
              format={format}
              onChange={onOrientationFormatChange}
              disabled={disabled}
            />
          )}
        </Stack>
        <Button
          variant="outlined"
          color="secondary"
          size="large"
          startIcon={<UseCurrentPoseIcon />}
          onClick={fillCurrentPose}
          disabled={disabled}
          // The icon has its 24 px box of the design, which the theme's
          // 16 px icons of every button would shrink. Its color is its own
          // (white at 0.56): off, it dims as much as the text (0.28).
          sx={{
            // Less than the design's 22 px, which is for a panel of 444 px:
            // in one of 350 px, as RobotPad's, the heading would break
            paddingX: "16px",
            whiteSpace: "nowrap",
            [`& .${buttonClasses.startIcon} svg`]: { width: 24, height: 24 },
            [`&.${buttonClasses.disabled} .${buttonClasses.startIcon} svg`]: {
              opacity: 0.5,
            },
          }}
        >
          {t("RobotControl.MoveTo.UseCurrentPose.bt")}
        </Button>
      </Stack>

      <Stack sx={{ gap: "8px" }}>
        {moveTo.frame && (
          <PanelSelect
            label={t("RobotControl.MoveTo.Frame.lb")}
            {...moveTo.frame}
            disabled={disabled}
          />
        )}
        <PoseField
          label={
            cartesian
              ? poseLabel
              : t("RobotControl.MoveTo.JointPositions.lb", {
                  unit: linear ? "mm" : "rad",
                })
          }
          text={text}
          onChange={type}
          onEnter={() => {
            if (disabled) return
            setPristine(false)
            check(text, true)
          }}
          error={error}
          disabled={disabled}
        />
      </Stack>

      <VelocityRow
        // Joints show as a rotation (°/s), linear axes and the TCP as a
        // translation (mm/s)
        motion={movesJoints && !linear ? "rotate" : "translate"}
        velocity={movesJoints ? jointVelocity.velocity : velocity}
        onChange={movesJoints ? jointVelocity.onChange : onVelocityChange}
        disabled={disabled}
      />

      <HoldToMoveButton
        state={submitted ? moveTo.state : "idle"}
        ready={ready}
        atPose={atPose}
        disabled={disabled}
        onMoveStart={() => {
          if (submitted) moveTo.onMoveStart(submitted.target)
        }}
        onMoveStop={moveTo.onMoveStop}
        stopRef={stopHold}
      />
    </Section>
  )
}

import Box from "@mui/material/Box"
import Divider from "@mui/material/Divider"
import IconButton from "@mui/material/IconButton"
import Stack from "@mui/material/Stack"
import type { SxProps, Theme } from "@mui/material/styles"
import Tooltip from "@mui/material/Tooltip"
import Typography from "@mui/material/Typography"
import { ContentCopyFilled } from "@wandelbots/icons/ContentCopyFilled"
import type {
  JoggingDetailsState,
  TrajectoryDetailsState,
} from "@wandelbots/nova-js/v2"
import { useCallback, useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { externalizeComponent } from "../../externalizeComponent"
import { axisColors } from "../axisColors"
import { poseToText } from "../robotControl/poseText"
import type {
  RobotControlPose,
  RobotControlSelect,
} from "../robotControl/robotControlTypes"
import { SmallSelect } from "../robotControl/SmallSelect"
import { useCopyText } from "../robotControl/useCopyText"
import { useEveryFrame } from "../robotControl/useEveryFrame"
import { OrientationFormatButton } from "./OrientationFormatButton"
import {
  DEFAULT_ORIENTATION_FORMAT,
  type OrientationFormat,
} from "./orientationFormat"
import { type PoseValue, poseValues } from "./poseValues"
import { StreamStatus } from "./StreamStatus"

export type { EulerConvention } from "./orientation"
export type { OrientationFormat } from "./orientationFormat"

/**
 * What the robot's motion stream reports: NOVA's
 * `execute.details.state.kind` of a jog or a trajectory
 */
export type CurrentPoseBarState =
  | JoggingDetailsState["kind"]
  | TrajectoryDetailsState["kind"]

/** What the app gives CurrentPoseBar: the pose, its TCP and frame, the state */
export type CurrentPoseBarProps = {
  /**
   * The TCP's pose relative to the frame, both chosen in the bar: position
   * in mm, orientation as a rotation vector in rad. Read on every frame;
   * null while unknown.
   */
  getCurrentPose: () => RobotControlPose | null
  /** The TCP whose pose the bar shows; the bar's own, not the panel's */
  tcp?: RobotControlSelect
  /** The coordinate system the pose is relative to */
  frame?: RobotControlSelect
  /** The state of the motion stream; none is "Ready" */
  state?: CurrentPoseBarState | null
  /**
   * An error that outlasts the motion that caused it, e.g. a jog stopped
   * near a collision; shown instead of the state
   */
  error?: string | null
  /** The orientation format, if the app keeps it; else the bar keeps its own */
  orientationFormat?: OrientationFormat
  onOrientationFormatChange?: (format: OrientationFormat) => void
  sx?: SxProps<Theme>
}

/** Figma's body3: the caption with less letter spacing */
const BODY3 = { letterSpacing: "0.17px" } as const

/** The colors of the value labels: X, Y and Z in the color of their axis */
const LABEL_COLORS: Record<PoseValue["kind"], string> = {
  ...axisColors,
  orientation: "grey.600",
}

function Label({ children, id }: { children: string; id?: string }) {
  return (
    <Typography
      id={id}
      variant="caption"
      color="text.secondary"
      noWrap
      sx={BODY3}
    >
      {children}
    </Typography>
  )
}

/** A select of the bar with its label to the left, e.g. the TCP */
function BarSelect({
  label,
  ...select
}: RobotControlSelect & { label: string }) {
  const labelId = useId()
  return (
    <Stack direction="row" sx={{ gap: "8px", alignItems: "center" }}>
      <Label id={labelId}>{label}</Label>
      {/* 4 px above and below the value, 34 px high: as the design */}
      <SmallSelect labelId={labelId} width="172px" paddingY="4px" {...select} />
    </Stack>
  )
}

const BarDivider = () => (
  <Divider orientation="vertical" flexItem={false} sx={{ height: "16px" }} />
)

/**
 * The bar under the 3D view: the TCP's current pose in a TCP and frame of
 * its own, a button to copy it, the orientation format, and the state of
 * the robot's motion stream. It has no frame of its own, no corners, border
 * or shadow: the app docks it along its bottom, or frames it as a card.
 */
export const CurrentPoseBar = externalizeComponent(
  ({
    getCurrentPose,
    tcp,
    frame,
    state,
    error,
    orientationFormat: appFormat,
    onOrientationFormatChange,
    sx,
  }: CurrentPoseBarProps) => {
    const { t } = useTranslation()
    const bar = useRef<HTMLDivElement>(null)
    const [ownFormat, setOwnFormat] = useState(DEFAULT_ORIENTATION_FORMAT)
    const format = appFormat ?? ownFormat
    const { copied, copy } = useCopyText()

    // The pose as text on every frame: it renders only when the pose changes,
    // and a new format shows at once
    const poseJson = useEveryFrame(() => JSON.stringify(getCurrentPose()), true)
    const pose = JSON.parse(poseJson) as RobotControlPose | null
    const values = poseValues(pose, format)

    // The app's latest functions, called through functions of the bar's own
    // that stay the same: the selects render again only for what they show
    const latest = useRef({ tcp, frame })
    latest.current = { tcp, frame }
    const changeTcp = useCallback(
      (id: string) => latest.current.tcp?.onChange(id),
      [],
    )
    const changeFrame = useCallback(
      (id: string) => latest.current.frame?.onChange(id),
      [],
    )

    function copyPose() {
      // The pose in the format shown, in which Move to reads it
      const current = getCurrentPose()
      if (current) void copy(poseToText(current, { format }))
    }

    return (
      <Box
        ref={bar}
        data-testid="current-pose-bar"
        // The bar shows no title: a screen reader names it
        role="group"
        aria-label={t("CurrentPose.Title.lb")}
        sx={[
          (theme) => ({
            // The pose in the middle, the stream's state at the end: the
            // pose stays in the middle whatever the state says. In a narrow
            // bar the state keeps its room (a long error up to 360 px, then
            // cut) and the pose moves left, then its values are cut.
            display: "grid",
            gridTemplateColumns: "1fr minmax(0, auto) 1fr",
            alignItems: "center",
            columnGap: "12px",
            // No space above and below: the 50 px hold the 34 px selects
            padding: "0 16px",
            minHeight: "50px",
            boxSizing: "border-box",
            background: theme.palette.backgroundPaperElevation?.[2],
          }),
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Stack
          direction="row"
          data-testid="current-pose-content"
          sx={{ gridColumn: 2, gap: "12px", alignItems: "center", minWidth: 0 }}
        >
          {/* The frame, then the TCP; then the values with the button of
              their orientation format before them */}
          {frame && (
            <BarSelect
              label={t("CurrentPose.Frame.lb")}
              options={frame.options}
              value={frame.value}
              onChange={changeFrame}
            />
          )}
          {frame && tcp && <BarDivider />}
          {tcp && (
            <BarSelect
              label={t("RobotControl.Tcp.lb")}
              options={tcp.options}
              value={tcp.value}
              onChange={changeTcp}
            />
          )}
          {(frame || tcp) && <BarDivider />}
          <OrientationFormatButton
            label={t("CurrentPose.OrientationFormat.ti")}
            above={bar}
            format={format}
            onChange={(next) => {
              setOwnFormat(next)
              onOrientationFormatChange?.(next)
            }}
          />
          <Stack
            direction="row"
            data-testid="current-pose-values"
            sx={{
              gap: "12px",
              alignItems: "center",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            {values.map(({ label, value, kind }, i) => (
              <Stack
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed order; ZXZ has Rz twice
                key={i}
                direction="row"
                sx={{ gap: kind === "orientation" ? "1px" : "2px" }}
              >
                <Typography
                  variant="caption"
                  sx={{ ...BODY3, color: LABEL_COLORS[kind] }}
                >
                  {label}
                </Typography>
                <Typography
                  variant="caption"
                  noWrap
                  sx={{
                    ...BODY3,
                    color: "text.secondary",
                    // Digits of one width: the values don't jump while jogging
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {value}
                </Typography>
              </Stack>
            ))}
          </Stack>
          <Tooltip
            title={t("CurrentPose.Copied.lb")}
            open={copied}
            disableHoverListener
            placement="top"
          >
            <span>
              <IconButton
                aria-label={t("CurrentPose.Copy.bt")}
                onClick={copyPose}
                disabled={!pose}
                sx={{
                  width: "30px",
                  height: "30px",
                  padding: "5px",
                  borderRadius: "10px",
                  color: "text.secondary",
                  "& svg": { width: "20px", height: "20px" },
                }}
              >
                <ContentCopyFilled />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Box sx={{ gridColumn: 3, justifySelf: "end", maxWidth: "360px" }}>
          <StreamStatus state={state} error={error} />
        </Box>
      </Box>
    )
  },
)

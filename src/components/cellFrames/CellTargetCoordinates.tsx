import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import type { Pose } from "@wandelbots/nova-js/v2"
import { useTranslation } from "react-i18next"
import { externalizeComponent } from "../../externalizeComponent"
import { poseInMotionGroupWorld } from "../../lib/cellFrames"
import { poseOf } from "../../lib/poseMath"
import {
  apiPoseOf,
  type CellMotionGroup,
  framesOfMotionGroup,
} from "./cellMotionGroup"

/** Props of {@link CellTargetCoordinates} */
export type CellTargetCoordinatesProps = {
  /** The target, taught in nova_world (mm, rotation vector) */
  target: Pose
  /** The motion groups of the cell */
  motionGroups: CellMotionGroup[]
  /** The ids of the motion groups that cannot reach the target */
  outOfReach?: readonly string[]
}

/**
 * The coordinates of a target taught in nova_world: in nova_world, the same
 * for every motion group, and in each motion group's world (the controller's
 * default world, which the teach pendant shows), different for each.
 */
export const CellTargetCoordinates = externalizeComponent(
  function CellTargetCoordinates({
    target,
    motionGroups,
    outOfReach = [],
  }: CellTargetCoordinatesProps) {
    const { t } = useTranslation()
    const taught = poseOf(target)

    return (
      <Stack gap={1.5}>
        <CoordinatesRow
          title={t("CellFrames.NovaWorld.lb")}
          pose={target}
          emphasized
        />
        {motionGroups.map((motionGroup) => (
          <CoordinatesRow
            key={motionGroup.id}
            title={t("CellFrames.MotionGroupWorld.lb", {
              name: motionGroup.name,
            })}
            color={motionGroup.color}
            note={
              outOfReach.includes(motionGroup.id)
                ? t("CellFrames.OutOfReach.lb")
                : undefined
            }
            pose={apiPoseOf(
              poseInMotionGroupWorld(taught, framesOfMotionGroup(motionGroup)),
            )}
          />
        ))}
      </Stack>
    )
  },
)

function CoordinatesRow({
  title,
  pose,
  color,
  note,
  emphasized = false,
}: {
  title: string
  pose: Pose
  color?: string
  note?: string
  emphasized?: boolean
}) {
  const position = pose.position ?? []
  const orientation = pose.orientation ?? []
  return (
    <Stack
      gap={0.5}
      sx={{
        pl: 1.5,
        borderLeft: 3,
        borderColor: color ?? "text.primary",
      }}
    >
      <Stack direction="row" gap={1} alignItems="baseline">
        <Typography
          variant="body2"
          sx={{ fontWeight: emphasized ? 600 : undefined }}
        >
          {title}
        </Typography>
        {note && (
          <Typography variant="caption" color="error">
            {note}
          </Typography>
        )}
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          columnGap: 2,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {(["X", "Y", "Z"] as const).map((axis, index) => (
          <Value
            key={axis}
            name={axis}
            value={`${shown(position[index], 1)} mm`}
          />
        ))}
        {(["RX", "RY", "RZ"] as const).map((axis, index) => (
          <Value
            key={axis}
            name={axis}
            value={shown(orientation[index], 3)}
            secondary
          />
        ))}
      </Box>
    </Stack>
  )
}

function Value({
  name,
  value,
  secondary = false,
}: {
  name: string
  value: string
  secondary?: boolean
}) {
  return (
    <Typography
      variant={secondary ? "caption" : "body2"}
      color={secondary ? "text.secondary" : "text.primary"}
      sx={{ fontVariantNumeric: "tabular-nums" }}
    >
      <Box component="span" sx={{ color: "text.secondary", mr: 0.5 }}>
        {name}
      </Box>
      {value}
    </Typography>
  )
}

/** A value with the given digits, without a minus sign before a zero */
function shown(value: number | undefined, digits: number): string {
  const text = (value ?? 0).toFixed(digits)
  return Number(text) === 0 ? (0).toFixed(digits) : text
}

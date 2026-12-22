import Box from "@mui/material/Box"
import { JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import {
  type GizmoHandlesProps,
  gizmoMeasures,
  overlayKey,
  overlayRef,
} from "./gizmoShared"
import { buttonProps, buttonStyle, highlightOf } from "./handleGrip"

/**
 * The translation handles: a button per direction, which is the bar along
 * its half of the axis, so it can be grabbed anywhere along it. And the axis
 * labels.
 */
export function TranslationHandles(props: GizmoHandlesProps) {
  const { disabled, overlay, size } = props
  const { gripPx, labelFontPx } = gizmoMeasures(size)

  return (
    <>
      {JOG_AXES.map((axis) => (
        <Box
          key={axis}
          component="span"
          aria-hidden
          ref={overlayRef(
            overlay,
            overlayKey({ axis, direction: "+" }, "label"),
          )}
          sx={{
            position: "absolute",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none",
            // Until placeArrows places it: it would show in the gizmo's corner
            visibility: "hidden",
            fontSize: labelFontPx,
            color: gizmoAxisColors[axis],
            opacity: disabled ? 0.4 : 1,
          }}
        >
          {axis.toUpperCase()}
        </Box>
      ))}

      {JOG_AXES.flatMap((axis) =>
        JOG_DIRECTIONS.map((direction) => {
          const handle = { axis, direction }
          return (
            <Box
              key={overlayKey(handle)}
              component="button"
              {...buttonProps(handle, props)}
              sx={{
                ...buttonStyle(disabled),
                height: gripPx,
                transformOrigin: "0 50%",
                borderRadius: `${gripPx / 2}px`,
                background: highlightOf(handle, props),
              }}
            />
          )
        }),
      )}
    </>
  )
}

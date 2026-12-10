import { cn } from "@wandelbots/hui"
import { JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import {
  type GizmoHandlesProps,
  gizmoMeasures,
  overlayKey,
  overlayRef,
} from "./gizmoShared"
import {
  BUTTON_CLASS_NAME,
  buttonProps,
  gripStyle,
  highlightOf,
} from "./handleGrip"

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
        <span
          key={axis}
          aria-hidden
          ref={overlayRef(
            overlay,
            overlayKey({ axis, direction: "+" }, "label"),
          )}
          className={cn(
            "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2",
            disabled && "opacity-40",
          )}
          style={{ fontSize: labelFontPx, color: gizmoAxisColors[axis] }}
        >
          {axis.toUpperCase()}
        </span>
      ))}

      {JOG_AXES.flatMap((axis) =>
        JOG_DIRECTIONS.map((direction) => {
          const handle = { axis, direction }
          return (
            <button
              key={overlayKey(handle)}
              {...buttonProps(handle, props)}
              className={BUTTON_CLASS_NAME}
              style={{
                ...gripStyle(disabled),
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

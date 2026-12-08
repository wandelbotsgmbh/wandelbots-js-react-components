import Box from "@mui/material/Box"
import { Fragment } from "react"
import { JOG_AXES, JOG_DIRECTIONS } from "../jogHandle"
import {
  type GizmoHandlesProps,
  gizmoMeasures,
  HALVES,
  NOWHERE,
  overlayKey,
  overlayRef,
} from "./gizmoShared"
import {
  buttonProps,
  buttonStyle,
  gripProps,
  gripStyle,
  highlightOf,
} from "./handleGrip"

/**
 * The rotation handles: a band along each arc, cut to it by RotationScene,
 * so it can be grabbed anywhere along it, and a round button on its
 * arrowhead, which names the handle and takes the keyboard's focus
 */
export function RotationHandles(props: GizmoHandlesProps) {
  const { disabled, overlay, size } = props
  const { gripPx } = gizmoMeasures(size)
  const band = { position: "absolute", inset: 0, clipPath: NOWHERE } as const

  return JOG_AXES.flatMap((axis) =>
    JOG_DIRECTIONS.map((direction) => {
      const handle = { axis, direction }
      const grip = gripProps(handle, props)
      return (
        <Fragment key={overlayKey(handle)}>
          {/* The highlight of the whole band, drawn once */}
          <Box
            component="span"
            aria-hidden
            ref={overlayRef(overlay, overlayKey(handle, "halo"))}
            sx={{
              ...band,
              pointerEvents: "none",
              background: highlightOf(handle, props),
            }}
          />
          {HALVES.map((half) => (
            <Box
              key={half}
              component="span"
              aria-hidden
              ref={overlayRef(overlay, overlayKey(handle, half))}
              {...grip}
              sx={{ ...band, ...gripStyle(disabled) }}
            />
          ))}
          <Box
            component="button"
            {...buttonProps(handle, props)}
            sx={{
              ...buttonStyle(disabled),
              width: gripPx,
              height: gripPx,
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              background: "transparent",
              // Where the arc has a band, the ring below goes around it
              "&[data-band='shown']:focus-visible": { outline: "none" },
            }}
          />
          {/* The keyboard's focus ring around the band: right after the button */}
          <Box
            component="svg"
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              overflow: "visible",
              pointerEvents: "none",
              display: "none",
              zIndex: 100,
              color: "primary.main",
              "button[data-band='shown']:focus-visible + &": {
                display: "block",
              },
            }}
          >
            <path
              ref={overlayRef(overlay, overlayKey(handle, "focus"))}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </Box>
        </Fragment>
      )
    }),
  )
}

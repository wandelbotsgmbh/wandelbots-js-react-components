import { cn } from "@wandelbots/hui"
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
  BUTTON_CLASS_NAME,
  buttonProps,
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
          <span
            aria-hidden
            ref={overlayRef(overlay, overlayKey(handle, "halo"))}
            className="pointer-events-none"
            style={{ ...band, background: highlightOf(handle, props) }}
          />
          {HALVES.map((half) => (
            <span
              key={half}
              aria-hidden
              ref={overlayRef(overlay, overlayKey(handle, half))}
              {...grip}
              style={{ ...band, ...gripStyle(disabled) }}
            />
          ))}
          <button
            {...buttonProps(handle, props)}
            // Where the arc has a band, the ring below goes around it
            className={cn(
              BUTTON_CLASS_NAME,
              "-translate-1/2 rounded-full bg-transparent data-[band=shown]:focus-visible:outline-none",
            )}
            style={{ ...gripStyle(disabled), width: gripPx, height: gripPx }}
          />
          {/* The keyboard's focus ring around the band: right after the button */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[100] hidden size-full overflow-visible text-primary [button[data-band=shown]:focus-visible+&]:block"
          >
            <path
              ref={overlayRef(overlay, overlayKey(handle, "focus"))}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </svg>
        </Fragment>
      )
    }),
  )
}

import { alpha, type Theme } from "@mui/material/styles"
import type { PointerEvent } from "react"
import { isSameJogHandle, type JogHandle } from "../jogHandle"
import { gizmoAxisColors } from "../joggingColors"
import {
  type GizmoHandlesProps,
  HALVES,
  overlayKey,
  overlayRef,
} from "./gizmoShared"

// What the handles of both gizmos share: how they show, take the pointer and
// name themselves

/** The highlight of a handle's grab area: stronger pressed than hovered */
export function highlightOf(
  handle: JogHandle,
  { isPressed, hovered }: Pick<GizmoHandlesProps, "isPressed" | "hovered">,
) {
  const color = gizmoAxisColors[handle.axis]
  if (isPressed(handle)) return alpha(color, 0.25)
  return isSameJogHandle(hovered, handle) ? alpha(color, 0.12) : "transparent"
}

/**
 * What each element that grabs a handle gets: hover, and the hold. The hold
 * goes on while the pointer is on any of the handle's grab elements (its
 * button, the halves of its band), e.g. along its band and on to its
 * arrowhead.
 */
export function gripProps(
  handle: JogHandle,
  {
    onHover,
    handlersFor,
    overlay,
  }: Pick<GizmoHandlesProps, "onHover" | "handlersFor" | "overlay">,
) {
  const hold = handlersFor(handle, (element) =>
    ["button", ...HALVES].some((part) =>
      overlay.current.get(overlayKey(handle, part))?.contains(element),
    ),
  )
  return {
    ...hold,
    onPointerEnter: () => onHover(handle),
    onPointerLeave: (event: PointerEvent<Element>) => {
      onHover(null)
      hold.onPointerLeave(event)
    },
  }
}

/** No browser gesture on an element that grabs a handle */
export const gripStyle = (disabled: boolean) =>
  ({
    cursor: disabled ? "default" : "pointer",
    touchAction: "none",
    userSelect: "none",
  }) as const

/** The props of a handle's button, which names it and takes the focus */
export const buttonProps = (handle: JogHandle, props: GizmoHandlesProps) => ({
  type: "button" as const,
  ref: overlayRef(props.overlay, overlayKey(handle)),
  disabled: props.disabled,
  "aria-label": props.label(handle),
  "aria-pressed": props.isPressed(handle),
  ...gripProps(handle, props),
})

/** The style of a handle's button, placed by the scene */
export const buttonStyle = (disabled: boolean) =>
  ({
    position: "absolute",
    padding: 0,
    border: "none",
    "&:focus-visible": {
      outline: (theme: Theme) => `2px solid ${theme.palette.primary.main}`,
    },
    ...gripStyle(disabled),
  }) as const

import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { Canvas } from "@react-three/fiber"
import { type RefObject, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Quaternion } from "three"
import { externalizeComponent } from "../../../externalizeComponent"
import {
  useWebGLRenderer,
  type WebGLUnavailableContext,
} from "../../utils/useWebGLRenderer"
import type { JogHandle } from "../jogHandle"
import { type JogControlsProps, useJogControls } from "../useJogControls"
import { GizmoScene } from "./GizmoScene"
import { type GizmoOverlay, gizmoRadiusPx } from "./gizmoShared"
import { RotationHandles } from "./RotationHandles"
import { Arcs, placeArcs } from "./RotationScene"
import { TranslationHandles } from "./TranslationHandles"
import { Arrow, placeArrows } from "./TranslationScene"
import { useFittingSquare } from "./useFittingSquare"
import { useJogFrameInView } from "./useJogFrameInView"

/**
 * Props of {@link JoggingGizmo}
 */
export type JoggingGizmoProps = JogControlsProps & {
  /**
   * NOVA's axes as the camera of the app's 3D view sees them, read every
   * animation frame. Fill it with a {@link JoggingGizmoOrientation} inside
   * the app's 3D scene. Start it empty (`useRef<Quaternion | null>(null)`):
   * until a first orientation arrives, the gizmo stays disabled rather than
   * point its arrows a way the 3D view does not.
   */
  orientation: RefObject<Quaternion | null>
  /**
   * Orientation of the frame the handles jog along, in NOVA's world
   * coordinates (Z up), e.g. the TCP's orientation as NOVA reports it for
   * the tool's frame. Defaults to NOVA's world frame.
   *
   * A frame that turns, such as the tool's, can be a function: the gizmo
   * calls it every animation frame, so it turns with the tool without
   * re-rendering React.
   */
  frameQuaternion?: Quaternion | (() => Quaternion)
  /**
   * Called when the browser cannot draw the gizmo (no WebGL), which then
   * says so instead of offering handles nobody sees: the app can offer
   * other jog controls then
   */
  onWebGLUnavailable?: (context: WebGLUnavailableContext) => void
}

/** What differs between the two gizmos */
const MOTIONS = {
  translate: { Axis: Arrow, place: placeArrows, Handles: TranslationHandles },
  rotate: { Axis: Arcs, place: placeArcs, Handles: RotationHandles },
}

/** How long the gizmo waits for its first orientation before it says so, in ms */
const ORIENTATION_WARNING_MS = 3000

/**
 * Whether `orientation` holds an orientation yet. Looks once per animation
 * frame until it does, which re-renders once; warns if none arrives.
 */
function useHasOrientation(orientation: RefObject<Quaternion | null>) {
  const [has, setHas] = useState(() => orientation.current !== null)

  useEffect(() => {
    if (has) return
    let frame = requestAnimationFrame(function check() {
      if (orientation.current !== null) setHas(true)
      else frame = requestAnimationFrame(check)
    })
    const warning = setTimeout(() => {
      if (orientation.current === null) {
        console.warn(
          "JoggingGizmo has no orientation, so it stays disabled. Put a JoggingGizmoOrientation with the same ref into the app's 3D scene.",
        )
      }
    }, ORIENTATION_WARNING_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(warning)
    }
  }, [has, orientation])

  return has
}

/**
 * Jogging by a gizmo drawn in the jog frame's axes as the camera sees them:
 * the handle that points right on screen moves the robot right on screen, and
 * orbiting the scene turns the gizmo with it.
 *
 * To translate, each axis is an arrow with a handle per direction; to
 * rotate, each axis has a circle about it with an arc per direction. A
 * handle is held with a pointer to jog, and the jog stops when it is let go
 * or leaves the handle. The handles are buttons laid over the drawing, so
 * assistive technology and tests find them by name; the keyboard reaches
 * them, but does not jog.
 *
 * The gizmo is the largest square that fits in the element around it, in its
 * middle, and follows its size. The app gives that element its size, e.g.
 * `width: 240, height: 240`, or `width: "100%", aspectRatio: 1`; an element
 * only as tall as its content leaves the gizmo no room.
 */
export const JoggingGizmo = externalizeComponent(
  ({
    orientation,
    frameQuaternion,
    motion = "translate",
    onJogStart,
    onJogStop,
    activeHandle,
    disabled: disabledByApp = false,
    onWebGLUnavailable,
  }: JoggingGizmoProps) => {
    const { t } = useTranslation()
    const { unavailable, makeRenderer } = useWebGLRenderer({
      onWebGLUnavailable,
    })
    const hasOrientation = useHasOrientation(orientation)
    const disabled = disabledByApp || !hasOrientation
    const { held, handlersFor, label, isPressed } = useJogControls({
      motion,
      onJogStart,
      onJogStop,
      activeHandle,
      disabled,
    })
    const jogFrame = useJogFrameInView(
      orientation,
      frameQuaternion,
      held !== null,
    )
    const [hovered, setHovered] = useState<JogHandle | null>(null)
    // A disabled gizmo shows no hover, though its bands still get the pointer
    const hover = disabled ? null : hovered

    // The handles of the other motion are other elements
    // biome-ignore lint/correctness/useExhaustiveDependencies: motion is the trigger
    useEffect(() => setHovered(null), [motion])

    // A map of handles per motion: the other motion's scene can still draw a
    // frame after a switch, and must not place these
    const [overlays] = useState<Record<typeof motion, RefObject<GizmoOverlay>>>(
      () => ({
        translate: { current: new Map() },
        rotate: { current: new Map() },
      }),
    )
    const overlay = overlays[motion]
    const { Axis, place, Handles } = MOTIONS[motion]
    const [box, size] = useFittingSquare<HTMLDivElement>()
    const radius = gizmoRadiusPx(size, motion)

    return (
      <Box
        ref={box}
        sx={{
          width: "100%",
          height: "100%",
          minWidth: 0,
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {unavailable ? (
          <Typography
            data-testid="jogging-gizmo-unavailable"
            variant="body2"
            color="text.secondary"
            textAlign="center"
          >
            {t("JoggingGizmo.WebGLUnavailable.lb")}
          </Typography>
        ) : (
          <Box
            data-testid="jogging-gizmo"
            // Inline: the size changes with every step of a resize
            style={{ width: size, height: size }}
            sx={{
              position: "relative",
              flexShrink: 0,
              // Keeps the z-indexes of the handles inside the gizmo: without
              // it, they would lie over the app's own elements that cover the
              // gizmo (e.g. a sticky header), and a press there would jog
              isolation: "isolate",
            }}
          >
            <Canvas
              orthographic
              flat
              frameloop="demand"
              // Up is set: an app that makes Z the default up (RobotPad does)
              // must not turn the gizmo's own camera. The zoom follows the
              // size (GizmoScene): a changed camera here would be a new one.
              camera={{
                position: [0, 0, 10],
                up: [0, 1, 0],
                near: 0.1,
                far: 100,
              }}
              gl={makeRenderer}
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <GizmoScene
                key={motion}
                orientation={jogFrame}
                lit={held ?? activeHandle ?? hover}
                disabled={disabled}
                size={size}
                radius={radius}
                overlay={overlay}
                place={place}
                Axis={Axis}
              />
            </Canvas>

            <Handles
              isPressed={isPressed}
              hovered={hover}
              disabled={disabled}
              size={size}
              onHover={setHovered}
              handlersFor={handlersFor}
              label={label}
              overlay={overlay}
            />
          </Box>
        )}
      </Box>
    )
  },
)

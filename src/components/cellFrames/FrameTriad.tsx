import { useTheme } from "@mui/material/styles"
import { Line } from "@react-three/drei"
import { useThree } from "@react-three/fiber"
import { type ReactNode, useEffect, useMemo } from "react"
import {
  CanvasTexture,
  type PerspectiveCamera,
  Quaternion,
  SRGBColorSpace,
  Vector2,
} from "three"
import type { PlainPose } from "../../lib/poseMath"

// The colours of the axes, as JoggingAxes draws them: X, Y, Z
const AXIS_COLORS = ["#ff2060", "#20df80", "#2080ff"] as const
const AXES = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
] as const

/** Drawn over the robots, so that a frame inside a robot stays visible */
export const OVERLAY_RENDER_ORDER = 10

/** How a frame's name looks */
export type FrameLabelStyle = {
  fontFamily: string
  /** In CSS px */
  fontSize: number
  fontWeight?: number
  color: string
  background: string
  /** The colour of the bar on the label's left; none if left out */
  accent?: string
}

/**
 * The styles of the frames' names from the theme: a plain one and a bold one
 * (for nova_world and a target). Made again only for another theme: a new
 * style draws the names again.
 */
export function useFrameLabelStyles(): {
  plain: FrameLabelStyle
  strong: FrameLabelStyle
} {
  const theme = useTheme()
  return useMemo(() => {
    const plain: FrameLabelStyle = {
      fontFamily: theme.typography.fontFamily ?? "sans-serif",
      fontSize: 11,
      color: theme.palette.text.primary,
      background: theme.palette.background.paper,
    }
    return { plain, strong: { ...plain, fontWeight: 600 } }
  }, [theme])
}

/** Props of {@link FrameTriad} */
export type FrameTriadProps = {
  /** The frame, in NOVA's coordinates (m) */
  pose: PlainPose
  /** The length of the axes, in m */
  size: number
  /** A name shown next to the frame; none if left out */
  label?: string
  /** How the name looks; needed for the name to show */
  labelStyle?: FrameLabelStyle
  /**
   * The line of the name, counted down from the frame: for frames at the
   * same place. Default: 0
   */
  labelLine?: number
  /** The marker at the frame's origin */
  children?: ReactNode
}

/**
 * The axes of a frame (X, Y, Z as JoggingAxes colours them), a marker at its
 * origin and its name. Drawn over the robots.
 */
export function FrameTriad({
  pose,
  size,
  label,
  labelStyle,
  labelLine = 0,
  children,
}: FrameTriadProps) {
  const { x, y, z, w } = pose.quaternion
  return (
    <group
      position={[pose.position[0], pose.position[1], pose.position[2]]}
      quaternion={new Quaternion(x, y, z, w)}
    >
      {AXES.map((axis, index) => (
        <Line
          key={AXIS_COLORS[index]}
          points={[
            [0, 0, 0],
            [axis[0] * size, axis[1] * size, axis[2] * size],
          ]}
          color={AXIS_COLORS[index]}
          lineWidth={3}
          depthTest={false}
          renderOrder={OVERLAY_RENDER_ORDER}
        />
      ))}
      {children}
      {label && labelStyle && (
        <FrameLabel text={label} style={labelStyle} line={labelLine} />
      )}
    </group>
  )
}

// The space between a frame's origin and its name, in CSS px
const LABEL_GAP = 8

/**
 * A name in the 3D view, of the same size on the screen at any distance: a
 * sprite with the text drawn on a canvas. It needs no fonts of its own and
 * no HTML over the canvas.
 */
function FrameLabel({
  text,
  style,
  line,
}: {
  text: string
  style: FrameLabelStyle
  line: number
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const viewHeight = useThree((state) => state.size.height)

  const label = useMemo(() => {
    const pixelRatio = Math.max(2, window.devicePixelRatio || 1)
    const font = `${style.fontWeight ?? 400} ${style.fontSize * pixelRatio}px ${style.fontFamily}`
    const padding = 6 * pixelRatio
    const accent = style.accent ? 3 * pixelRatio : 0

    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d")
    if (!context) return null
    context.font = font
    const textWidth = context.measureText(text).width
    canvas.width = Math.ceil(textWidth + 2 * padding + accent)
    canvas.height = Math.ceil(style.fontSize * 1.6 * pixelRatio)

    // The size of the canvas resets the context
    context.font = font
    context.globalAlpha = 0.9
    context.fillStyle = style.background
    context.beginPath()
    context.roundRect(0, 0, canvas.width, canvas.height, 4 * pixelRatio)
    context.fill()
    context.globalAlpha = 1
    if (style.accent) {
      context.fillStyle = style.accent
      context.fillRect(0, 0, accent, canvas.height)
    }
    context.fillStyle = style.color
    context.textBaseline = "middle"
    context.fillText(text, accent + padding, canvas.height / 2)

    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return {
      texture,
      width: canvas.width / pixelRatio,
      height: canvas.height / pixelRatio,
    }
  }, [text, style])

  useEffect(() => () => label?.texture.dispose(), [label])

  if (!label) return null

  // Without size attenuation, a scale of 2 · tan(fov / 2) fills the height
  // of the view
  const perPixel =
    (2 * Math.tan(((camera.fov ?? 50) * Math.PI) / 360)) / viewHeight
  return (
    <sprite
      scale={[label.width * perPixel, label.height * perPixel, 1]}
      // The anchor above the sprite's middle moves the sprite down a line
      center={new Vector2(-LABEL_GAP / label.width, 0.5 + line * 1.1)}
      renderOrder={OVERLAY_RENDER_ORDER + 1}
    >
      <spriteMaterial
        map={label.texture}
        sizeAttenuation={false}
        depthTest={false}
        transparent
      />
    </sprite>
  )
}

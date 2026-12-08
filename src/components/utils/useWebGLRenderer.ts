import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { WebGLRenderer, type WebGLRendererParameters } from "three"
import { isWebGLAvailable } from "./webglSupport"

/** Where it was found that the browser cannot draw 3D */
export type WebGLUnavailableContext = "preflight" | "renderer"

/** Options of {@link useWebGLRenderer} */
export type WebGLRendererOptions = {
  /**
   * Called once when the browser cannot draw 3D: found before the canvas
   * mounts ("preflight"), or when its renderer cannot be made ("renderer")
   */
  onWebGLUnavailable?: (context: WebGLUnavailableContext) => void
}

/**
 * The renderer of a React Three Fiber `<Canvas>` (its `gl` prop) that does
 * not leave the canvas loading forever when the browser cannot draw 3D:
 * `unavailable` says whether to show something else instead of the canvas.
 *
 * three.js' `WebGLRenderer` throws when the browser cannot make a WebGL
 * context, inside React Three Fiber's async setup, where no React error
 * boundary catches it. So the browser is checked before the canvas mounts,
 * and a renderer that still cannot be made sets `unavailable` too.
 */
export function useWebGLRenderer({
  onWebGLUnavailable,
}: WebGLRendererOptions = {}) {
  const webglAvailable = useMemo(() => isWebGLAvailable(), [])
  const [rendererFailed, setRendererFailed] = useState(false)
  const unavailable: WebGLUnavailableContext | null = !webglAvailable
    ? "preflight"
    : rendererFailed
      ? "renderer"
      : null

  // The callback as it is now, for the effect below
  const callback = useRef(onWebGLUnavailable)
  callback.current = onWebGLUnavailable

  useEffect(() => {
    if (unavailable) callback.current?.(unavailable)
  }, [unavailable])

  const makeRenderer = useCallback((defaults: WebGLRendererParameters) => {
    try {
      return new WebGLRenderer({ ...defaults, antialias: true, alpha: true })
    } catch (error) {
      // The context can still fail here, though the check passed (lost
      // between the two, say)
      console.warn("Failed to create WebGL renderer", error)
      setRendererFailed(true)
      throw error
    }
  }, [])

  return { unavailable, makeRenderer }
}

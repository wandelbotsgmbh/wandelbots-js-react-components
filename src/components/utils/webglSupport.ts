/**
 * Whether the browser can make a WebGL context: checked before a 3D view
 * mounts (see useWebGLRenderer)
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas")
    const gl = (canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null
    // Freed at once: a page keeps only a few, and the 3D view needs one
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return gl != null
  } catch {
    return false
  }
}

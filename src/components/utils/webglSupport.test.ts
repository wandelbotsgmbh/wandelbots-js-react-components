import { describe, expect, it, vi } from "vitest"
import { isWebGLAvailable } from "./webglSupport"

describe("isWebGLAvailable", () => {
  it("frees the context it makes to check: a page keeps only a few, and the app's 3D view needs one", () => {
    const loseContext = vi.fn()
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
    getContext.mockReturnValue({
      getExtension: (name: string) =>
        name === "WEBGL_lose_context" ? { loseContext } : null,
    } as never)

    expect(isWebGLAvailable()).toBe(true)
    expect(loseContext).toHaveBeenCalledOnce()
    getContext.mockRestore()
  })
})

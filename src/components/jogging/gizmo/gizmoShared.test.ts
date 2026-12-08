import { describe, expect, it } from "vitest"
import { gizmoMeasures, gizmoRadiusPx } from "./gizmoShared"

describe("gizmoMeasures", () => {
  it("keeps a gizmo in proportion: at half the size, the grab areas and the room around it are half as large", () => {
    const large = gizmoMeasures(200)
    const small = gizmoMeasures(100)

    for (const key of [
      "marginPx",
      "gripPx",
      "innerPx",
      "beyondTipPx",
      "minTipPx",
    ] as const) {
      expect(small[key]).toBeCloseTo(large[key] / 2)
    }
  })
})

describe("gizmoRadiusPx", () => {
  it("stays drawable in a gizmo not measured yet", () => {
    expect(gizmoRadiusPx(0, "translate")).toBeGreaterThan(0)
    expect(gizmoRadiusPx(0, "rotate")).toBeGreaterThan(0)
  })
})

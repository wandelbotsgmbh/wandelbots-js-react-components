import { afterEach, describe, expect, it } from "vitest"
import { i18n } from "./config"

describe("the i18n of the library", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en")
  })

  it("shows the English texts in a language that it does not have", async () => {
    await i18n.changeLanguage("fr")
    expect(i18n.t("Jogging.Velocity.lb")).toBe("Velocity")
  })

  it("shows the German texts in a German language of a country", async () => {
    await i18n.changeLanguage("de-AT")
    expect(i18n.t("Jogging.Velocity.lb")).toBe("Geschwindigkeit")
  })
})

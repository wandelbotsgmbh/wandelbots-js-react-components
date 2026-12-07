import { describe, expect, it } from "vitest"
import { appLink, fillLink, fillQuery } from "./links"

const robotPad = { baseUrl: "/cell/robot-pad/" }

describe("fillLink", () => {
  it("fills each placeholder URL-encoded", () => {
    expect(
      fillLink("cells/{cell}/robots/{controller}?group={motionGroup}#{tcp}", {
        cell: "cell",
        controller: "ur10e",
        motionGroup: "0@ur10e",
        tcp: "tool 0/a",
      }),
    ).toBe("cells/cell/robots/ur10e?group=0%40ur10e#tool%200%2Fa")
    expect(fillLink("?q={query}", { query: "a&b=c d" })).toBe(
      "?q=a%26b%3Dc%20d",
    )
  })

  it("fills a placeholder each time it is in the link", () => {
    expect(fillLink("{cell}/{cell}", { cell: "a" })).toBe("a/a")
  })

  it("never fills a placeholder in a value", () => {
    expect(
      fillLink("{controller}/{tcp}", { controller: "{tcp}", tcp: "t" }),
    ).toBe("%7Btcp%7D/t")
  })

  it("keeps other text in braces", () => {
    expect(fillLink("a/{name}", {})).toBe("a/{name}")
  })

  it("gives nothing when a value is missing", () => {
    expect(fillLink("cells/{cell}", {})).toBeUndefined()
  })

  it("gives nothing for a value that would leave its place", () => {
    expect(fillLink("tcps/{tcp}", { tcp: ".." })).toBeUndefined()
    expect(fillLink("tcps/{tcp}", { tcp: "." })).toBeUndefined()
    expect(fillLink("tcps/{tcp}/x", { tcp: "" })).toBeUndefined()
    // Dots inside a name are fine
    expect(fillLink("tcps/{tcp}", { tcp: "a..b" })).toBe("tcps/a..b")
  })
})

describe("appLink", () => {
  it("joins the link with the base URL of the app", () => {
    expect(
      appLink(robotPad, "?motionGroup={motionGroup}", { motionGroup: "0@ur" }),
    ).toBe("/cell/robot-pad/?motionGroup=0%40ur")
    expect(appLink({ baseUrl: "/settings/" }, "", {})).toBe("/settings/")
    expect(
      appLink(
        { baseUrl: "https://nova.example/settings/" },
        "cells#robots",
        {},
      ),
    ).toBe("https://nova.example/settings/cells#robots")
  })

  it.each([
    "https://example.org",
    "javascript:alert(1)",
    "/settings",
    "//example.org",
    "../settings",
    "a/../../settings",
    "a b",
    "a\\b",
  ])("refuses the link %j, which would leave the app", (link) => {
    expect(appLink(robotPad, link, {})).toBeUndefined()
  })

  it("refuses an encoded '..', which a browser reads as '..'", () => {
    // The pattern of the schema lets them through
    expect(appLink(robotPad, "%2e%2e/settings", {})).toBeUndefined()
    expect(appLink(robotPad, "a/.%2E/%2e./settings", {})).toBeUndefined()
    // One encoded dot stays in the app
    expect(appLink(robotPad, "%2e/jog", {})).toBe("/cell/robot-pad/%2e/jog")
  })

  it("refuses a value that would leave the app", () => {
    expect(appLink(robotPad, "{tcp}", { tcp: ".." })).toBeUndefined()
    expect(appLink(robotPad, "{tcp}", { tcp: "%2e%2e" })).toBe(
      "/cell/robot-pad/%252e%252e",
    )
  })
})

describe("fillQuery", () => {
  it("fills {query} of an address", () => {
    expect(fillQuery("/cell/robot-wiki/?q={query}", "gripper finger")).toBe(
      "/cell/robot-wiki/?q=gripper%20finger",
    )
  })
})

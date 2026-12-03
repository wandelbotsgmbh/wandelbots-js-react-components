import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest"
import {
  Capability,
  createSearchIndexLoader,
  type FetchFunction,
  findSearchResults,
  loadNovaThings,
  type NovaSession,
  novaApps,
  searchItems,
} from "./index"

/**
 * The flow of the example of the README, through the entry of the package,
 * against a fake NOVA instance: one cell "cell" with a physical UR10e, Robot
 * Pad with its search index, and the installed app "robot-wiki" with its own.
 */

/** The URL of the instance, as the NOVA client of the app has it */
const NOVA = "https://nova.example"

const POSE = { position: [0, 0, 0], orientation: [0, 0, 0] }

/** The file that Robot Pad serves (`public/search-index.json`, 2026-11-27) */
const ROBOT_PAD_FILE = {
  version: 1,
  entries: [
    {
      id: "home",
      kind: "page",
      title: { en: "Robot Pad", de: "Robot Pad" },
      keywords: {
        en: ["RobotPad", "Pose Storage", "poses"],
        de: ["RobotPad", "Posenspeicher", "Posen"],
      },
      link: "",
    },
    {
      id: "jog",
      kind: "action",
      for: "motion-group",
      title: { en: "Jog", de: "Verfahren" },
      keywords: {
        en: ["jogging", "move robot", "RobotPad"],
        de: ["joggen", "Roboter bewegen", "RobotPad"],
      },
      link: "?motionGroup={motionGroup}",
      capability: "can_operate_controllers",
    },
  ],
}

/** The example of the plan for the test app "robot wiki" */
const ROBOT_WIKI_FILE = {
  version: 1,
  entries: [
    {
      id: "home",
      kind: "page",
      title: { en: "Robot wiki" },
      keywords: { en: ["wiki", "documentation"] },
      link: "",
    },
    {
      id: "search",
      kind: "search",
      title: { en: "Search in the robot wiki" },
      keywords: { en: ["wiki"] },
      link: "?q={query}",
    },
  ],
}

/** What the instance answers, by address */
const ANSWERS: Record<string, unknown> = {
  "/api/v2/cells": ["cell"],
  "/api/v2/cells/cell": {
    name: "cell",
    controllers: [
      {
        name: "ur10e",
        configuration: {
          kind: "UniversalrobotsController",
          controller_ip: "192.168.1.20",
        },
      },
    ],
    apps: [
      {
        name: "robot-wiki",
        app_icon: "wiki.svg",
        container_image: { image: "robot-wiki" },
        port: 8080,
      },
    ],
  },
  "/api/v2/cells/cell/controllers/ur10e/description": {
    connected_motion_groups: ["0@ur10e"],
    supports_freedrive: true,
    supports_control: true,
    supports_safety_zones: true,
  },
  "/api/v2/cells/cell/controllers/ur10e/motion-groups/0%40ur10e/description": {
    motion_group_model: "UniversalRobots_UR10e",
    tcps: { tool0: { name: "tool0", pose: POSE } },
  },
  "/cell/robot-pad/search-index.json": ROBOT_PAD_FILE,
  "/cell/robot-wiki/search-index.json": ROBOT_WIKI_FILE,
}

/**
 * Every other address answers 404 with an HTML page, as the test instance
 * does. The API is at the URL of the instance, the apps on the host of the page.
 */
function novaInstance() {
  const asked: string[] = []
  const fetch: FetchFunction = async (url) => {
    asked.push(url)
    // With the slash: "https://nova.example.org" is another host
    const answer =
      ANSWERS[url.startsWith(`${NOVA}/`) ? url.slice(NOVA.length) : url]
    return answer === undefined
      ? new Response("<!doctype html><title>404: Not found</title>", {
          status: 404,
          headers: { "content-type": "text/html" },
        })
      : new Response(JSON.stringify(answer), {
          headers: { "content-type": "application/json" },
        })
  }
  return { fetch, asked }
}

/** `openSearch` of the README, with the fake instance in place of the `fetch` of the browser */
async function openSearch(fetch: FetchFunction, session: NovaSession) {
  // `loadNovaThings` asks with the `fetch` of the browser
  vi.stubGlobal("fetch", fetch)
  const loader = createSearchIndexLoader({ fetch })
  const things = await loadNovaThings({ nova: NOVA })
  const apps = novaApps({
    cells: things.cells,
    installedApps: things.installedApps,
    session,
  })
  const indexes = await loader.load(apps)
  return {
    requests: things.requests,
    items: searchItems({ apps, indexes, things, session, language: "en" }),
  }
}

// Not `new URL(…, import.meta.url)`: Vite makes it an address of its server
const README = readFileSync(resolve(import.meta.dirname, "README.md"), "utf8")

describe("the example of the README", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("takes the global fetch, as the README gives it", () => {
    expectTypeOf(fetch).toExtend<FetchFunction>()
  })

  it("finds 'jog ur10e' in Robot Pad as the README says, without a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { fetch, asked } = novaInstance()
    // An operator of the cell
    const session: NovaSession = {
      session_id: "operator-session",
      capabilities: [
        { capability: Capability.CAN_ACCESS_CELLS, resource_ids: ["cell"] },
        {
          capability: Capability.CAN_OPERATE_CONTROLLERS,
          resource_ids: ["cell"],
        },
      ],
    }

    const { requests, items } = await openSearch(fetch, session)
    const results = findSearchResults("jog ur10e", items, {
      currentApp: "cell/robot-pad",
      currentCell: "cell",
    })

    expect(results).toHaveLength(1)
    const { title, path, appName, href } = results[0]?.item ?? {}
    expect({ title, path, appName, href }).toEqual({
      title: "Jog",
      path: ["0@ur10e"],
      appName: "Robot Pad",
      href: "/cell/robot-pad/?motionGroup=0%40ur10e",
    })
    // The README shows the same values
    for (const [field, value] of Object.entries({
      title,
      path,
      appName,
      href,
    })) {
      expect(README).toContain(`${field}: ${JSON.stringify(value)}`)
    }

    // 1 + C + R + M: the list of cells, 1 cell, 1 robot controller, 1 motion group
    expect(requests).toBe(4)
    // Then the search indexes of the apps that the operator may open. Signals
    // answers 404 with an HTML page: no entries and no warning.
    expect(asked.slice(requests)).toEqual([
      "/cell/robot-pad/search-index.json",
      "/cell/signals/search-index.json",
    ])
    expect(warn).not.toHaveBeenCalled()
  })

  it("gives a developer of the cell the search entry of the installed robot wiki", async () => {
    const { fetch, asked } = novaInstance()
    const developer: NovaSession = {
      session_id: "developer-session",
      capabilities: [
        { capability: Capability.CAN_ACCESS_CELLS, resource_ids: ["cell"] },
        { capability: Capability.CAN_MANAGE_APPS, resource_ids: ["cell"] },
      ],
    }

    const { items } = await openSearch(fetch, developer)
    const results = findSearchResults("wiki gripper", items)

    expect(
      results.map(({ item }) => ({ title: item.title, href: item.href })),
    ).toEqual([
      {
        title: "Search in the robot wiki: gripper",
        href: "/cell/robot-wiki/?q=gripper",
      },
    ])
    // A developer may open the App Store, not Settings
    expect(asked).toContain("/store/search-index.json")
    expect(asked).not.toContain("/settings/search-index.json")
    // "Jog" needs can_operate_controllers, which the developer does not have
    expect(findSearchResults("jog", items)).toEqual([])
  })
})

import { afterEach, describe, expect, it, vi } from "vitest"
import { createNovaClient } from "../../lib/novaConnection"
import type { FetchFunction } from "../fetch"
import {
  loadNovaThings,
  loadNovaThingsWith,
  manufacturerLabel,
} from "./loadNovaThings"

/** Answers of the NOVA API, by path; every other path answers 404 */
function api(answers: Record<string, unknown>) {
  const asked: string[] = []
  const fetch: FetchFunction = async (url) => {
    asked.push(url)
    const path = url.replace(/^\/api\/v2/, "")
    return path in answers
      ? new Response(JSON.stringify(answers[path]), {
          headers: { "content-type": "application/json" },
        })
      : new Response("Not found", { status: 404 })
  }
  return { fetch, asked }
}

const pose = { position: [0, 0, 0], orientation: [0, 0, 0] }

/** Two cells, three robot controllers, three motion groups */
const ANSWERS = {
  "/cells": ["cell", "welding"],
  "/cells/cell": {
    name: "cell",
    description: "Assembly line",
    controllers: [
      {
        name: "ur10e",
        configuration: {
          kind: "UniversalrobotsController",
          controller_ip: "192.168.1.20",
        },
      },
      {
        name: "kuka",
        configuration: {
          kind: "VirtualController",
          manufacturer: "kuka",
          type: "kuka-kr6",
        },
      },
    ],
    apps: [{ name: "robot-wiki", app_icon: "wiki.svg", container_image: {} }],
  },
  "/cells/welding": {
    name: "welding",
    controllers: [
      {
        name: "abb",
        configuration: { kind: "AbbController", controller_ip: "10.0.0.7" },
      },
    ],
  },
  "/cells/cell/controllers/ur10e/description": {
    connected_motion_groups: ["0@ur10e"],
  },
  "/cells/cell/controllers/kuka/description": {
    connected_motion_groups: ["1@kuka", "0@kuka"],
  },
  "/cells/cell/controllers/ur10e/motion-groups/0%40ur10e/description": {
    motion_group_model: "UniversalRobots_UR10e",
    tcps: {
      tool0: { name: "tool0", pose },
      tcp_gripper: { name: "Gripper", pose },
    },
  },
  "/cells/cell/controllers/kuka/motion-groups/0%40kuka/description": {
    motion_group_model: "KUKA_KR6",
  },
  "/cells/cell/controllers/kuka/motion-groups/1%40kuka/description": {
    motion_group_model: "KUKA_KL250",
  },
  // The ABB is not connected: its description answers 404
}

describe("loadNovaThings", () => {
  it("reads the cells, robot controllers, motion groups and TCPs", async () => {
    const { fetch } = api(ANSWERS)

    const { cells, installedApps } = await loadNovaThingsWith({
      fetch,
      apiBaseUrl: "/api/v2/",
    })

    expect(cells).toEqual([
      {
        name: "cell",
        description: "Assembly line",
        controllers: [
          {
            name: "kuka",
            manufacturer: "KUKA",
            // The model of the motion group with the lowest number
            model: "KUKA_KR6",
            isVirtual: true,
            motionGroups: [
              { id: "1@kuka", model: "KUKA_KL250", tcps: [] },
              { id: "0@kuka", model: "KUKA_KR6", tcps: [] },
            ],
          },
          {
            name: "ur10e",
            manufacturer: "Universal Robots",
            model: "UniversalRobots_UR10e",
            ip: "192.168.1.20",
            isVirtual: false,
            motionGroups: [
              {
                id: "0@ur10e",
                model: "UniversalRobots_UR10e",
                tcps: [{ id: "tool0" }, { id: "tcp_gripper", name: "Gripper" }],
              },
            ],
          },
        ],
      },
      {
        name: "welding",
        controllers: [
          {
            name: "abb",
            manufacturer: "ABB",
            ip: "10.0.0.7",
            isVirtual: false,
            motionGroups: [],
          },
        ],
      },
    ])
    expect(installedApps).toEqual({
      cell: [{ name: "robot-wiki", app_icon: "wiki.svg" }],
      welding: [],
    })
  })

  it("makes 1 + C + R + M requests", async () => {
    const { fetch, asked } = api(ANSWERS)

    const { requests } = await loadNovaThingsWith({
      fetch,
      apiBaseUrl: "/api/v2",
    })

    // 1 list of cells, 2 cells, 3 robot controllers, 3 motion groups
    expect(requests).toBe(9)
    expect(asked).toHaveLength(9)
  })

  it("asks only for the cells that it is given", async () => {
    const { fetch, asked } = api(ANSWERS)

    const { cells, requests } = await loadNovaThingsWith({
      fetch,
      apiBaseUrl: "/api/v2",
      cells: ["welding"],
    })

    expect(cells.map(({ name }) => name)).toEqual(["welding"])
    expect(asked).toEqual([
      "/api/v2/cells/welding",
      "/api/v2/cells/welding/controllers/abb/description",
    ])
    expect(requests).toBe(2)
  })

  it("gives what it can read when requests fail", async () => {
    const { fetch } = api({ "/cells": ["cell"] })
    const failing: FetchFunction = async () => {
      throw new TypeError("Failed to fetch")
    }

    expect(
      (await loadNovaThingsWith({ fetch, apiBaseUrl: "/api/v2" })).cells,
    ).toEqual([{ name: "cell", controllers: [] }])
    expect(
      await loadNovaThingsWith({ fetch: failing, apiBaseUrl: "/api/v2" }),
    ).toEqual({
      cells: [],
      installedApps: {},
      requests: 1,
    })
  })
})

describe("loadNovaThings: the NOVA connection", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** The `fetch` of the browser, which answers an empty list of cells */
  function browserFetch() {
    const fetch = vi.fn<FetchFunction>(
      async () =>
        new Response("[]", { headers: { "content-type": "application/json" } }),
    )
    vi.stubGlobal("fetch", fetch)
    return fetch
  }

  it("asks the API of the instance with the access token of the NOVA client of the app", async () => {
    const fetch = browserFetch()

    await loadNovaThings({
      nova: {
        config: { instanceUrl: "https://nova.example/", accessToken: "old" },
        accessToken: "token",
      },
    })

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "https://nova.example/api/v2/cells",
      {
        headers: { Accept: "application/json", Authorization: "Bearer token" },
      },
    )
  })

  it("takes the token of the configuration when the client has none", async () => {
    const fetch = browserFetch()

    await loadNovaThings({
      nova: {
        config: { instanceUrl: "https://nova.example", accessToken: "token" },
        accessToken: null,
      },
    })

    expect(fetch.mock.calls[0]?.[1]).toEqual({
      headers: { Accept: "application/json", Authorization: "Bearer token" },
    })
  })

  it("sends no token for the URL of an instance, also with the token of an earlier login in the browser", async () => {
    const fetch = browserFetch()
    // The NOVA client of the library would take this token
    localStorage.setItem("wbjs.access_token", "earlier-login")

    try {
      await loadNovaThings({ nova: "http://172.31.13.174" })
    } finally {
      localStorage.removeItem("wbjs.access_token")
    }

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "http://172.31.13.174/api/v2/cells",
      { headers: { Accept: "application/json" } },
    )
  })

  it("reads the URL of the instance as the NOVA client of the library does", async () => {
    const fetch = browserFetch()
    const urls = [
      "172.31.13.174",
      "abc.instance.wandelbots.io",
      "http://abc.instance.wandelbots.io",
      "https://nova.example/some/page",
    ]

    for (const nova of urls) {
      await loadNovaThings({ nova })
    }

    const asked = fetch.mock.calls.map(([url]) => url)
    expect(asked).toEqual([
      "http://172.31.13.174/api/v2/cells",
      "https://abc.instance.wandelbots.io/api/v2/cells",
      "http://abc.instance.wandelbots.io/api/v2/cells",
      "https://nova.example/api/v2/cells",
    ])
    // The same as the client of the library, also after an update of nova-js
    expect(asked).toEqual(
      urls.map(
        (url) =>
          `${new URL("/api/v2", createNovaClient(url).instanceUrl).href}/cells`,
      ),
    )
  })

  it("asks only for the cells that it is given", async () => {
    const fetch = browserFetch()

    await loadNovaThings({ nova: "https://nova.example", cells: ["a b"] })

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://nova.example/api/v2/cells/a%20b",
    ])
  })
})

describe("manufacturerLabel", () => {
  it("names the manufacturer as NovaDeck does", () => {
    expect(manufacturerLabel({ kind: "AbbController" })).toBe("ABB")
    expect(manufacturerLabel({ kind: "StaubliController" })).toBe("Stäubli")
    expect(
      manufacturerLabel({
        kind: "VirtualController",
        manufacturer: "universalrobots",
      }),
    ).toBe("Universal Robots")
    expect(
      manufacturerLabel({ kind: "VirtualController", manufacturer: "unitree" }),
    ).toBe("unitree")
    expect(manufacturerLabel({ kind: "UnitreeController" })).toBe("Unitree")
    expect(manufacturerLabel({})).toBeUndefined()
  })
})

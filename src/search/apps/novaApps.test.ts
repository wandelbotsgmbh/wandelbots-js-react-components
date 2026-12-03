import { describe, expect, it } from "vitest"
import {
  appOfDefinition,
  installedAppsFromNats,
  type NovaApp,
  novaApps,
  WORKSPACES_APP,
} from "./novaApps"
import type { NovaSession } from "../rights/appAccess"
import { Capability } from "../rights/capabilities"
import { textIn } from "../texts"

/** An instance without authorization: every right */
const NO_AUTH: NovaSession = { session_id: "default", capabilities: [] }

function sessionWith(
  ...capabilities: (string | [string, string[]])[]
): NovaSession {
  return {
    session_id: "some-session",
    capabilities: capabilities.map((capability) =>
      typeof capability === "string"
        ? { capability }
        : { capability: capability[0], resource_ids: capability[1] },
    ),
  }
}

const keys = (apps: NovaApp[]) => apps.map(({ key }) => key)

describe("novaApps", () => {
  it("lists the system apps, then in each cell NOVA's own apps and the installed apps by name", () => {
    const apps = novaApps({
      cells: [{ name: "cell" }, { name: "welding" }],
      installedApps: {
        cell: [
          { name: "vscode", app_icon: "icon.svg" },
          { name: "robot-wiki" },
        ],
      },
      session: NO_AUTH,
    })

    expect(keys(apps)).toEqual([
      "appManager",
      "docs",
      "api",
      "settings",
      "cell/robot-pad",
      "cell/signals",
      "cell/robot-wiki",
      "cell/vscode",
      "welding/robot-pad",
      "welding/signals",
    ])
  })

  it("knows where each app is and where its search index is", () => {
    const apps = novaApps({
      cells: [{ name: "cell" }],
      installedApps: { cell: [{ name: "robot-wiki", app_icon: "wiki.svg" }] },
      session: NO_AUTH,
    })
    const where = apps.map(
      ({ key, href, baseUrl, searchIndexUrl, openInNewTab }) => ({
        key,
        href,
        baseUrl,
        searchIndexUrl,
        ...(openInNewTab ? { openInNewTab } : {}),
      }),
    )

    expect(where).toEqual([
      {
        key: "appManager",
        href: "/store",
        baseUrl: "/store/",
        searchIndexUrl: "/store/search-index.json",
      },
      {
        key: "docs",
        href: "/docs",
        baseUrl: "/docs/",
        searchIndexUrl: undefined,
        openInNewTab: true,
      },
      {
        key: "api",
        href: "/api/v2/ui",
        baseUrl: "/api/v2/ui/",
        searchIndexUrl: undefined,
      },
      {
        key: "settings",
        href: "/settings",
        baseUrl: "/settings/",
        searchIndexUrl: "/settings/search-index.json",
      },
      {
        key: "cell/robot-pad",
        href: "/cell/robot-pad",
        baseUrl: "/cell/robot-pad/",
        searchIndexUrl: "/cell/robot-pad/search-index.json",
      },
      {
        key: "cell/signals",
        href: "/cell/signals",
        baseUrl: "/cell/signals/",
        searchIndexUrl: "/cell/signals/search-index.json",
      },
      {
        key: "cell/robot-wiki",
        href: "/cell/robot-wiki",
        baseUrl: "/cell/robot-wiki/",
        searchIndexUrl: "/cell/robot-wiki/search-index.json",
      },
    ])
    expect(apps.find(({ key }) => key === "cell/robot-wiki")?.icon).toBe(
      "/cell/robot-wiki/wiki.svg",
    )
    expect(apps.find(({ key }) => key === "settings")?.icon).toBe(
      "/img/app_icons/configuration.svg",
    )
  })

  it("names the apps in English and German, as the homescreen does", () => {
    const apps = novaApps({ cells: [{ name: "cell" }], session: NO_AUTH })

    expect(apps.map(({ name }) => textIn(name, "en"))).toEqual([
      "App Store",
      "Documentation",
      "NOVA API",
      "Setup",
      "Robot Pad",
      "Signals",
    ])
    expect(apps.map(({ name }) => textIn(name, "de"))).toEqual([
      "App Store",
      "Dokumentation",
      "NOVA API",
      "Einrichtung",
      "Robot Pad",
      "Signale",
    ])
  })

  it("puts NOVA in front of every address with an origin", () => {
    const [store] = novaApps({
      cells: [],
      session: NO_AUTH,
      origin: "https://nova.example",
    })

    expect(store).toMatchObject({
      href: "https://nova.example/store",
      searchIndexUrl: "https://nova.example/store/search-index.json",
      icon: "https://nova.example/img/app_icons/app_manager.svg",
    })
  })

  it("leaves out an installed app with the name of one of NOVA's own cell apps", () => {
    const apps = novaApps({
      cells: [{ name: "cell" }],
      installedApps: { cell: [{ name: "robot-pad" }, { name: "signals" }] },
      session: NO_AUTH,
    })

    expect(apps.filter(({ isInstalled }) => isInstalled)).toEqual([])
  })

  it("reads the installed apps of a cell named like a property of every object", () => {
    const apps = novaApps({
      cells: [{ name: "constructor" }],
      installedApps: {},
      session: NO_AUTH,
    })

    expect(keys(apps).slice(4)).toEqual([
      "constructor/robot-pad",
      "constructor/signals",
    ])
  })
})

describe("novaApps: the apps that the user may open", () => {
  const cells = [{ name: "a" }, { name: "b" }]
  const installedApps = {
    a: [{ name: "vscode" }, { name: "program-operator" }],
    b: [{ name: "vscode" }],
  }

  it("shows an operator Documentation, and the apps of NOVA and Program Operator in the own cell", () => {
    const operator = sessionWith(
      [Capability.CAN_ACCESS_CELLS, ["a"]],
      [Capability.CAN_ACCESS_APPS, ["a"]],
      [Capability.CAN_OPERATE_CONTROLLERS, ["a"]],
    )

    expect(keys(novaApps({ cells, installedApps, session: operator }))).toEqual(
      ["docs", "a/robot-pad", "a/signals", "a/program-operator"],
    )
  })

  it("shows a developer the App Store and the installed apps of the cells that the developer manages", () => {
    const developer = sessionWith(
      [Capability.CAN_ACCESS_CELLS, ["a", "b"]],
      [Capability.CAN_MANAGE_APPS, ["a"]],
    )

    expect(
      keys(novaApps({ cells, installedApps, session: developer })),
    ).toEqual([
      "appManager",
      "docs",
      "a/robot-pad",
      "a/signals",
      "a/program-operator",
      "a/vscode",
      "b/robot-pad",
      "b/signals",
    ])
  })

  it("shows Settings and the NOVA API to a user who can manage cells", () => {
    const admin = sessionWith(
      Capability.CAN_MANAGE_CELLS,
      Capability.CAN_ACCESS_CELLS,
      Capability.CAN_MANAGE_APPS,
    )

    expect(keys(novaApps({ cells, installedApps, session: admin }))).toEqual([
      "appManager",
      "docs",
      "api",
      "settings",
      "a/robot-pad",
      "a/signals",
      "a/program-operator",
      "a/vscode",
      "b/robot-pad",
      "b/signals",
      "b/vscode",
    ])
  })

  it("takes the session of an instance without authorization as NOVA answers it", () => {
    // "capabilities": null, as GET /api/v2/session answers it
    const session: NovaSession = { session_id: "default", capabilities: null }

    expect(keys(novaApps({ cells, installedApps, session }))).toEqual(
      keys(novaApps({ cells, installedApps, session: NO_AUTH })),
    )
  })

  it("shows only Documentation while the session loads", () => {
    expect(
      keys(novaApps({ cells, installedApps, session: undefined })),
    ).toEqual(["docs"])
  })
})

describe("novaApps: adjust", () => {
  it("lets an app change where an app opens", () => {
    const apps = novaApps({
      cells: [{ name: "cell" }],
      session: NO_AUTH,
      adjust: (list) =>
        list.map((app) =>
          app.id === "signals"
            ? { ...app, href: `/settings/cells/${app.cell}/signals` }
            : app,
        ),
    })
    const signals = apps.find(({ id }) => id === "signals")

    expect(signals?.href).toBe("/settings/cells/cell/signals")
    // Its search index stays where the app is
    expect(signals?.searchIndexUrl).toBe("/cell/signals/search-index.json")
  })

  it("checks the rights of what it adds: no right opens Workspaces, as in NovaDeck today", () => {
    const withWorkspaces = (session: NovaSession) =>
      novaApps({
        cells: [],
        session,
        adjust: (list) => [appOfDefinition(WORKSPACES_APP, {}), ...list],
      })

    expect(keys(withWorkspaces(NO_AUTH))).not.toContain("workspaces")
    expect(
      keys(withWorkspaces(sessionWith(Capability.CAN_MANAGE_CELLS))),
    ).not.toContain("workspaces")
  })

  it("needs a cell for a cell app", () => {
    expect(() =>
      appOfDefinition({ ...WORKSPACES_APP, scope: "cell" }, {}),
    ).toThrow("needs a cell")
  })
})

describe("installedAppsFromNats", () => {
  it("reads the apps of each cell from the subjects, without the deleted apps", () => {
    expect(
      installedAppsFromNats({
        "nova.v2.cells.a.apps.vscode": { name: "vscode", app_icon: "code.png" },
        "nova.v2.cells.ab.apps.robot-wiki": { name: "robot-wiki" },
        "nova.v2.cells.a.apps.deleted": {},
        "nova.v2.cells.a.apps.gone": null,
        "nova.v2.cells.a.status": { name: "not an app" },
        "nova.v2.cells.a.apps.vscode.extra": { name: "not an app" },
      }),
    ).toEqual({
      a: [{ name: "vscode", app_icon: "code.png" }],
      ab: [{ name: "robot-wiki" }],
    })
  })
})

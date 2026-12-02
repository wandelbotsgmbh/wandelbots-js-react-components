import { describe, expect, it } from "vitest"
import { type NovaApp, novaApps } from "../apps/novaApps"
import { Capability } from "../rights/capabilities"
import { searchItems } from "./searchItems"
import type { EntrySearchItem } from "./searchTypes"
import type { NovaThings } from "../things/novaThings"
import {
  appsFor,
  indexesOf,
  itemsFor,
  NO_AUTH,
  SETTINGS_ENTRIES,
  sessionWith,
  THINGS,
} from "../__fixtures__/searchFixtures"

/** What a row shows of an item, and where it leads */
const rows = (items: EntrySearchItem[]) =>
  items.map(({ title, path, href, cell, group }) => ({
    title,
    path,
    href,
    cell,
    group,
  }))

const ofEntry = (items: EntrySearchItem[], appId: string, entryId: string) =>
  items.filter(({ app, entry }) => app.id === appId && entry.id === entryId)

const ONE_CELL: NovaThings = { cells: THINGS.cells.slice(0, 1) }

describe("searchItems: a result for each thing", () => {
  it("gives 'Jog' of Robot Pad once per motion group, each in the cell of its motion group", () => {
    // Robot Pad in 2 cells with 3 motion groups in total
    expect(rows(ofEntry(itemsFor(), "robot-pad", "jog"))).toEqual([
      {
        title: "Jog",
        path: ["cell", "0@ur10e"],
        href: "/cell/robot-pad/?motionGroup=0%40ur10e",
        cell: "cell",
        group: "actions",
      },
      {
        title: "Jog",
        path: ["cell", "0@kuka"],
        href: "/cell/robot-pad/?motionGroup=0%40kuka",
        cell: "cell",
        group: "actions",
      },
      {
        title: "Jog",
        path: ["welding", "0@abb"],
        href: "/welding/robot-pad/?motionGroup=0%40abb",
        cell: "welding",
        group: "actions",
      },
    ])
  })

  it("gives the details page of each cell, with the cell as its title", () => {
    expect(rows(ofEntry(itemsFor(), "settings", "cell"))).toEqual([
      {
        title: "cell",
        path: [],
        href: "/settings/cells/cell",
        cell: "cell",
        group: "cells",
      },
      {
        title: "welding",
        path: [],
        href: "/settings/cells/welding",
        cell: "welding",
        group: "cells",
      },
    ])
  })

  it("gives the details page of each robot controller, with its name as its title", () => {
    const robots = ofEntry(itemsFor(), "settings", "robot")

    expect(rows(robots)).toEqual([
      {
        title: "ur10e",
        path: ["cell"],
        href: "/settings/cells/cell/robots/ur10e",
        cell: "cell",
        group: "controllers",
      },
      {
        title: "kuka",
        path: ["cell"],
        href: "/settings/cells/cell/robots/kuka",
        cell: "cell",
        group: "controllers",
      },
      {
        title: "abb",
        path: ["welding"],
        href: "/settings/cells/welding/robots/abb",
        cell: "welding",
        group: "controllers",
      },
    ])
    expect(robots[0]?.details).toEqual([
      "Universal Robots",
      "UniversalRobots_UR10e",
    ])
    // Found by the entry, its manufacturer, its model, its address and its kind
    expect(robots[0]?.terms).toEqual([
      "Robot controller",
      "robot",
      "Roboter",
      "Universal Robots",
      "UniversalRobots_UR10e",
      { label: "IP", value: "192.168.1.20" },
      "physical robot",
      "real robot",
      "hardware",
      "physischer Roboter",
      "echter Roboter",
    ])
    expect(robots[1]?.terms).toContain("virtual robot")
  })

  it("gives the details page of each motion group, with its id as its title", () => {
    expect(rows(ofEntry(itemsFor(), "settings", "motion-group"))).toEqual([
      {
        title: "0@ur10e",
        path: ["cell"],
        href: "/settings/cells/cell/robots/ur10e#0%40ur10e",
        cell: "cell",
        group: "motion-groups",
      },
      {
        title: "0@kuka",
        path: ["cell"],
        href: "/settings/cells/cell/robots/kuka#0%40kuka",
        cell: "cell",
        group: "motion-groups",
      },
      {
        title: "0@abb",
        path: ["welding"],
        href: "/settings/cells/welding/robots/abb#0%40abb",
        cell: "welding",
        group: "motion-groups",
      },
    ])
  })

  it("gives the details page of each TCP, with its motion group in the path", () => {
    const tcps = ofEntry(itemsFor(), "settings", "tcp")

    expect(rows(tcps)).toEqual([
      {
        title: "tool0",
        path: ["cell", "0@ur10e"],
        href: "/settings/cells/cell/robots/ur10e?panel=tcps&motionGroup=0%40ur10e&tcp=tool0",
        cell: "cell",
        group: "tcps",
      },
      {
        title: "Gripper",
        path: ["cell", "0@ur10e"],
        href: "/settings/cells/cell/robots/ur10e?panel=tcps&motionGroup=0%40ur10e&tcp=tcp_gripper",
        cell: "cell",
        group: "tcps",
      },
      {
        title: "tool0",
        path: ["welding", "0@abb"],
        href: "/settings/cells/welding/robots/abb?panel=tcps&motionGroup=0%40abb&tcp=tool0",
        cell: "welding",
        group: "tcps",
      },
    ])
    // A TCP with a name is also found by its id
    expect(tcps[1]?.terms).toContain("tcp_gripper")
  })

  it("gives a page for each cell with the title of the entry and the cell in its path, in the pages", () => {
    const signals = ofEntry(itemsFor(), "settings", "robot-signals")

    expect(rows(signals)).toEqual([
      {
        title: "Robot signals",
        path: ["cell"],
        href: "/settings/cells/cell/io/robot-signals",
        cell: "cell",
        group: "pages",
      },
      {
        title: "Robot signals",
        path: ["welding"],
        href: "/settings/cells/welding/io/robot-signals",
        cell: "welding",
        group: "pages",
      },
    ])
    // Only the keywords of the page find it; the cell narrows a search
    expect(signals[0]?.terms).toEqual(["I/O", "inputs", "outputs", "Eingänge"])
    expect(signals[0]?.context).toEqual(["Setup", "cell", "Assembly line"])
    expect(signals[0]?.details).toBeUndefined()
  })

  it("gives an action for each robot controller, with the robot controller in the path", () => {
    const clones = ofEntry(itemsFor(), "settings", "clone")

    expect(
      clones.map(({ title, path, icon }) => ({ title, path, icon })),
    ).toEqual([
      {
        title: "Clone robot",
        path: ["cell", "ur10e"],
        icon: "ContentCopyFilled",
      },
      {
        title: "Clone robot",
        path: ["cell", "kuka"],
        icon: "ContentCopyFilled",
      },
      {
        title: "Clone robot",
        path: ["welding", "abb"],
        icon: "ContentCopyFilled",
      },
    ])
    // Only the keywords of the action find it; the robot controller narrows a search
    expect(clones[0]?.terms).toEqual(["copy"])
    expect(clones[0]?.context).toEqual(
      expect.arrayContaining([
        "cell",
        "ur10e",
        "Universal Robots",
        "192.168.1.20",
        "Setup",
      ]),
    )
  })

  it("gives the things of its own cell to a cell app, and those of every cell to a system app", () => {
    const items = itemsFor()

    expect(
      ofEntry(items, "robot-pad", "jog").map(({ app, cell }) => [
        app.key,
        cell,
      ]),
    ).toEqual([
      ["cell/robot-pad", "cell"],
      ["cell/robot-pad", "cell"],
      ["welding/robot-pad", "welding"],
    ])
    expect(
      new Set(ofEntry(items, "settings", "robot").map(({ cell }) => cell)),
    ).toEqual(new Set(["cell", "welding"]))
  })

  it("gives no results for robot controllers, motion groups and TCPs without their data", () => {
    const items = itemsFor(NO_AUTH, {
      things: { cells: [{ name: "cell" }, { name: "welding" }] },
    })

    expect(items.map(({ key }) => key)).toEqual([
      "settings/backup",
      "settings/cell:cell",
      "settings/cell:welding",
      "settings/robot-signals:cell",
      "settings/robot-signals:welding",
      "cell/robot-wiki/home",
      "cell/robot-wiki/search",
    ])
  })
})

describe("searchItems: what a row shows", () => {
  it("shows no cell name with only one cell", () => {
    const items = itemsFor(NO_AUTH, { things: ONE_CELL })

    expect(ofEntry(items, "robot-pad", "jog").map(({ path }) => path)).toEqual([
      ["0@ur10e"],
      ["0@kuka"],
    ])
    expect(ofEntry(items, "settings", "robot").map(({ path }) => path)).toEqual(
      [[], []],
    )
    expect(ofEntry(items, "robot-wiki", "home")[0]?.path).toEqual([])
    const [signals] = ofEntry(items, "settings", "robot-signals")
    expect(signals?.path).toEqual([])
    // The search still finds the items by their cell
    expect(ofEntry(items, "robot-wiki", "home")[0]?.context).toContain("cell")
    expect(signals?.context).toContain("cell")
  })

  it("shows the cell of a result of a cell app with two cells", () => {
    expect(ofEntry(itemsFor(), "robot-wiki", "home")[0]?.path).toEqual(["cell"])
  })

  it("shows the texts and the app name in the language of the page, and finds the keywords of every language", () => {
    const items = itemsFor(NO_AUTH, { language: "de" })
    const [backup] = ofEntry(items, "settings", "backup")
    const [robot] = ofEntry(items, "settings", "robot")

    expect(backup?.title).toBe("Konfigurationssicherung")
    expect(backup?.appName).toBe("Einrichtung")
    expect(backup?.terms).toEqual(["backup", "Sicherung"])
    expect(robot?.terms.slice(0, 3)).toEqual([
      "Robotersteuerung",
      "robot",
      "Roboter",
    ])
    // A text without German shows the English one
    expect(ofEntry(items, "settings", "tcp")[0]?.terms[0]).toBe("TCP")
  })

  it("names the app of each item, for the row and for the order", () => {
    const [wiki] = ofEntry(itemsFor(), "robot-wiki", "home")

    expect(wiki).toMatchObject({
      appKey: "cell/robot-wiki",
      appName: "robot-wiki",
      kind: "page",
      group: "pages",
      href: "/cell/robot-wiki/",
    })
  })

  it("keeps {query} in the address of a search entry", () => {
    const [search] = ofEntry(itemsFor(), "robot-wiki", "search")

    expect(search).toMatchObject({
      group: "searches",
      queryHref: "/cell/robot-wiki/?q={query}",
      href: "/cell/robot-wiki/?q=",
      terms: ["wiki"],
    })
  })

  it("gives each item a key of its own", () => {
    const keys = itemsFor().map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toContain("welding/robot-pad/jog:welding/abb/0@abb")
  })
})

describe("searchItems: rights", () => {
  it("shows an entry with a capability only in the cells where the user has it", () => {
    // May open Robot Pad in both cells, but jog only in "cell"
    const operator = sessionWith(
      [Capability.CAN_ACCESS_CELLS, ["cell", "welding"]],
      [Capability.CAN_OPERATE_CONTROLLERS, ["cell"]],
    )

    expect(
      ofEntry(itemsFor(operator), "robot-pad", "jog").map(({ path }) => path),
    ).toEqual([
      ["cell", "0@ur10e"],
      ["cell", "0@kuka"],
    ])
  })

  it("shows an entry with a capability of the instance only to a user with it", () => {
    const admin = sessionWith(Capability.CAN_MANAGE_CELLS)
    const withBackup = sessionWith(
      Capability.CAN_MANAGE_CELLS,
      Capability.CAN_BACKUP_SYSTEM,
    )

    expect(ofEntry(itemsFor(admin), "settings", "backup")).toEqual([])
    expect(ofEntry(itemsFor(withBackup), "settings", "backup")).toHaveLength(1)
  })

  it("shows nothing while the session loads: the user may open no app with a search index yet", () => {
    const apps = appsFor(NO_AUTH)
    const items = searchItems({
      apps,
      indexes: indexesOf(apps),
      things: THINGS,
      session: undefined,
      language: "en",
    })

    expect(items).toEqual([])
  })

  it("never shows the entries of an app that the user may not open", () => {
    // An operator may not open Settings, nor the installed robot wiki
    const operator = sessionWith(
      [Capability.CAN_ACCESS_CELLS, ["cell", "welding"]],
      [Capability.CAN_OPERATE_CONTROLLERS, ["cell", "welding"]],
    )
    const everyApp = appsFor(NO_AUTH)
    const appIdsOf = (apps: NovaApp[]) =>
      new Set(
        searchItems({
          apps,
          // Even when the indexes of every app are known
          indexes: indexesOf(everyApp),
          things: THINGS,
          session: operator,
          language: "en",
        }).map(({ app }) => app.id),
      )

    expect(appIdsOf(appsFor(operator))).toEqual(new Set(["robot-pad"]))
    // Also when the list has the apps that the user may not open
    expect(appIdsOf(everyApp)).toEqual(new Set(["robot-pad"]))
  })

  it("skips the search index of the current app", () => {
    const apps = appsFor(NO_AUTH)
    const items = searchItems({
      apps,
      indexes: indexesOf(apps),
      things: THINGS,
      session: NO_AUTH,
      language: "en",
      skipIndexOf: "settings",
    })

    expect(items.some(({ app }) => app.id === "settings")).toBe(false)
    expect(items.some(({ app }) => app.id === "robot-pad")).toBe(true)
  })
})

describe("searchItems: links", () => {
  it("leaves out an entry whose link cannot be filled", () => {
    // {cell} in a system app without for: the loader leaves it out already
    const apps = novaApps({ cells: THINGS.cells, session: NO_AUTH })
    const items = searchItems({
      apps,
      indexes: new Map([
        [
          "settings",
          [
            ...SETTINGS_ENTRIES.slice(0, 1),
            { id: "x", kind: "page", title: { en: "X" }, link: "cells/{cell}" },
          ],
        ],
      ]),
      things: THINGS,
      session: NO_AUTH,
      language: "en",
    })

    expect(items.map(({ key }) => key)).toEqual(["settings/backup"])
  })

  it("leaves out a thing whose name would leave the app", () => {
    const things: NovaThings = {
      cells: [
        {
          name: "cell",
          controllers: [
            {
              name: "r",
              motionGroups: [
                { id: "0@r", tcps: [{ id: ".." }, { id: "tool0" }] },
              ],
            },
          ],
        },
      ],
    }

    expect(
      ofEntry(itemsFor(NO_AUTH, { things }), "settings", "tcp").map(
        ({ title }) => title,
      ),
    ).toEqual(["tool0"])
  })
})

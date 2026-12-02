import { describe, expect, it } from "vitest"
import {
  findSearchResults,
  groupSearchResults,
  groupsWithoutQuery,
} from "./searchResults"
import type { SearchGroup, SearchItem } from "./searchTypes"
import { itemsFor } from "../__fixtures__/searchFixtures"

function item(
  key: string,
  title: string,
  extra: Partial<SearchItem> = {},
): SearchItem {
  return {
    key,
    group: "pages",
    title,
    path: [],
    terms: [],
    href: `/${key}`,
    ...extra,
  }
}

/** Each group as its id and the keys of its results, in their order */
function shape(groups: SearchGroup[]) {
  return groups.map((group) => [
    group.id,
    group.results.map(({ item }) => item.key),
  ])
}

const titles = (query: string, items = itemsFor()) =>
  findSearchResults(query, items).map(
    ({ item }) => `${item.title} (${item.path.join(" › ")})`,
  )

describe("findSearchResults: search entries", () => {
  it("shows a search entry when the first word is one of its keywords, with the rest of the search as {query}", () => {
    const [result, ...others] = findSearchResults("wiki gripper", itemsFor())

    expect(others).toEqual([])
    expect(result?.item).toMatchObject({
      title: "Search in the robot wiki: gripper",
      href: "/cell/robot-wiki/?q=gripper",
      query: "gripper",
      group: "searches",
    })
    // The keyword "wiki" is also in the title: the row marks it there
    expect(result?.match.titleRanges).toEqual([[20, 24]])
  })

  it("keeps the rest of the search as written, URL-encoded in the link", () => {
    const [result] = findSearchResults("  wiki   Gripper & finger ", itemsFor())

    expect(result?.item.title).toBe(
      "Search in the robot wiki: Gripper & finger",
    )
    expect(result?.item.href).toBe("/cell/robot-wiki/?q=Gripper%20%26%20finger")
  })

  it("finds it by a keyword that its title does not have, without marks", () => {
    const items = itemsFor().map((each) =>
      each.entry.id === "search" ? { ...each, title: "Look it up" } : each,
    )
    const [result, ...others] = findSearchResults("wiki gripper", items)

    expect(others).toEqual([])
    expect(result?.item.title).toBe("Look it up: gripper")
    expect(result?.match.titleRanges).toEqual([])
  })

  it("does not show it when the first word is only in its title", () => {
    // The title is "Search in the robot wiki"; its only keyword is "wiki"
    expect(titles("robot pad")).toEqual([])
    expect(titles("search gripper")).toEqual([])
    expect(titles("the gripper")).toEqual([])
  })

  it("does not show it without more words", () => {
    expect(titles("wiki")).toEqual(["Robot wiki (cell)"])
  })

  it("does not show it when only a later word finds it", () => {
    expect(titles("gripper wiki")).toEqual([])
  })

  it("does not show it for a rest that would leave the app", () => {
    expect(titles("wiki ..")).toEqual([])
  })
})

describe("findSearchResults: the NOVA things", () => {
  it("finds the details page of a robot controller by its name, and not its actions", () => {
    expect(titles("ur10e")).toEqual(["ur10e (cell)", "0@ur10e (cell)"])
  })

  it("finds a page of each cell by its title, and the cell only narrows the search", () => {
    expect(titles("signals")).toEqual([
      "Robot signals (cell)",
      "Robot signals (welding)",
    ])
    expect(titles("signals welding")).toEqual(["Robot signals (welding)"])
    // The name of the cell finds the details page of the cell, not its pages
    expect(titles("welding")).toEqual(["welding ()"])
  })

  it("finds an action for a thing when the search names the action and the thing", () => {
    expect(titles("jog ur10e")).toEqual(["Jog (cell › 0@ur10e)"])
    expect(titles("clone abb")).toEqual(["Clone robot (welding › abb)"])
    expect(titles("jog virtual")).toEqual([
      "Jog (cell › 0@kuka)",
      "Jog (welding › 0@abb)",
    ])
  })

  it("finds a robot controller by its address, and names the address for the row", () => {
    const [result] = findSearchResults("192.168", itemsFor())

    expect(result?.item.title).toBe("ur10e")
    expect(result?.match.matchedTerm).toEqual({
      label: "IP",
      value: "192.168.1.20",
    })
  })

  it("finds the robot controllers by their manufacturer and their kind", () => {
    // The model of the motion group is "UniversalRobots_UR10e"
    expect(titles("universal")).toEqual(["ur10e (cell)", "0@ur10e (cell)"])
    expect(titles("simulation")).toEqual(["kuka (cell)", "abb (welding)"])
  })

  it("finds the TCPs by their name and by their motion group", () => {
    expect(titles("gripper")).toEqual(["Gripper (cell › 0@ur10e)"])
    expect(titles("tool0 abb")).toEqual(["tool0 (welding › 0@abb)"])
  })

  it("finds an entry by a keyword of another language", () => {
    expect(titles("sicherung")).toEqual(["Configuration backup ()"])
  })

  it("narrows a search by the app", () => {
    expect(titles("jog robot pad")).toHaveLength(3)
    // The name of the app alone finds none of its entries
    expect(titles("robot pad")).toEqual([])
  })
})

describe("findSearchResults: the order", () => {
  const backups = [
    item("settings-a", "Configuration backup", {
      appKey: "settings",
      cell: "a",
    }),
    item("settings-b", "Configuration backup", {
      appKey: "settings",
      cell: "b",
    }),
    item("wiki-a", "Configuration backup", { appKey: "a/wiki", cell: "a" }),
    item("wiki-b", "Configuration backup", { appKey: "b/wiki", cell: "b" }),
  ]
  const keys = (order = {}) =>
    findSearchResults("backup", backups, order).map(({ item }) => item.key)

  it("puts the results of the current app first, then those of the current cell", () => {
    expect(keys()).toEqual(["settings-a", "settings-b", "wiki-a", "wiki-b"])
    expect(keys({ currentCell: "b" })).toEqual([
      "settings-b",
      "wiki-b",
      "settings-a",
      "wiki-a",
    ])
    expect(keys({ currentApp: "b/wiki", currentCell: "a" })).toEqual([
      "wiki-b",
      "settings-a",
      "wiki-a",
      "settings-b",
    ])
  })

  it("keeps the score first", () => {
    const items = [
      item("other", "Backup", { appKey: "other" }),
      item("current", "Configuration backup", { appKey: "current", cell: "a" }),
    ]

    expect(
      findSearchResults("backup", items, {
        currentApp: "current",
        currentCell: "a",
      }).map(({ item, score }) => [item.key, score]),
    ).toEqual([
      ["other", 100],
      ["current", 75],
    ])
  })

  it("orders equal results by the order of their groups", () => {
    const items = [
      item("tcp", "Backup", { group: "tcps" }),
      item("own", "Backup", { group: "needs-attention" }),
      item("action", "Backup", { group: "actions" }),
    ]

    expect(
      findSearchResults("backup", items).map(({ item }) => item.key),
    ).toEqual(["action", "tcp", "own"])
    expect(
      findSearchResults("backup", items, {
        groupOrder: ["needs-attention", "pages", "actions", "tcps"],
      }).map(({ item }) => item.key),
    ).toEqual(["own", "action", "tcp"])
  })
})

// The tests of NovaDeck's `groupSearchResults`, with groups by kind
describe("groupSearchResults", () => {
  it("puts the best results of a group first, and keeps the order of the items on equal scores", () => {
    const groups = groupSearchResults("cell", [
      item("delete", "Delete cell"),
      item("details", "Cell name and description"),
      item("overview", "Cells overview"),
      item("robots", "Robots"),
    ])

    expect(shape(groups)).toEqual([
      ["pages", ["details", "overview", "delete"]],
    ])
  })

  it("puts the group with the best result first", () => {
    const groups = groupSearchResults("update", [
      item("software", "NOVA OS version and update"),
      item("update", "Update to NOVA OS 26.9.0", { group: "actions" }),
    ])

    expect(shape(groups)).toEqual([
      ["actions", ["update"]],
      ["pages", ["software"]],
    ])
  })

  it("orders groups with equally good results by the order of the groups", () => {
    const groups = groupSearchResults("logs", [
      item("download", "Download diagnosis package", {
        group: "actions",
        terms: ["logs"],
      }),
      item("diagnosis", "Diagnosis package", { terms: ["logs"] }),
    ])

    expect(shape(groups)).toEqual([
      ["pages", ["diagnosis"]],
      ["actions", ["download"]],
    ])
  })

  it("leaves out a group without results", () => {
    const groups = groupSearchResults("backup", [
      item("backup", "Configuration backup"),
      item("cell", "Create cell", { group: "actions" }),
    ])

    expect(shape(groups)).toEqual([["pages", ["backup"]]])
  })

  it("puts the items of the cell of the page first", () => {
    const items = [
      item("backup-a", "Configuration backup", { cell: "a" }),
      item("backup-b", "Configuration backup", { cell: "b" }),
    ]
    const groups = groupSearchResults("backup", items, { currentCell: "b" })

    expect(shape(groups)).toEqual([["pages", ["backup-b", "backup-a"]]])
    // The cell orders equal scores; it adds no points
    expect(groups[0]?.results[0]?.score).toBe(75)
  })

  it("finds nothing for an empty search", () => {
    expect(groupSearchResults("  ", [item("robots", "Robots")])).toEqual([])
    expect(groupSearchResults("", itemsFor())).toEqual([])
  })

  it("groups the results of the search indexes by kind", () => {
    // A details page in the group of its thing
    expect(shape(groupSearchResults("ur10e", itemsFor()))).toEqual([
      ["controllers", ["settings/robot:cell/ur10e"]],
      ["motion-groups", ["settings/motion-group:cell/ur10e/0@ur10e"]],
    ])
    // A page for each thing in the pages
    expect(shape(groupSearchResults("signals", itemsFor()))).toEqual([
      [
        "pages",
        ["settings/robot-signals:cell", "settings/robot-signals:welding"],
      ],
    ])
  })
})

describe("groupsWithoutQuery", () => {
  it("gives the items in groups in the order of the groups, and each group as given", () => {
    const groups = groupsWithoutQuery(
      [
        item("update", "Update to NOVA OS 26.9.0", { group: "actions" }),
        item("robot", "abb-irb1200 has an error", { group: "needs-attention" }),
        item("sriov", "No network interface supports SR-IOV", {
          group: "needs-attention",
        }),
      ],
      { groupOrder: ["needs-attention", "pages", "actions"] },
    )

    expect(shape(groups)).toEqual([
      ["needs-attention", ["robot", "sriov"]],
      ["actions", ["update"]],
    ])
    expect(groups[0]?.results[0]?.match.titleRanges).toEqual([])
  })

  it("gives nothing without items", () => {
    expect(groupsWithoutQuery([])).toEqual([])
  })
})

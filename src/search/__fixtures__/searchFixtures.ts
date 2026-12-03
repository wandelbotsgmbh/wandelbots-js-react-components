import { vi } from "vitest"
import { type NovaApp, type NovaAppsOptions, novaApps } from "../apps/novaApps"
import type { FetchFunction } from "../fetch"
import type { SearchIndexEntry } from "../format/searchIndex"
import type { SearchIndexes } from "../loading/searchIndexLoader"
import type { NovaSession } from "../rights/appAccess"
import { Capability } from "../rights/capabilities"
import { searchItems } from "../results/searchItems"
import type { NovaThings } from "../things/novaThings"

/** An instance without authorization: every right */
export const NO_AUTH: NovaSession = { session_id: "default", capabilities: [] }

export function sessionWith(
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

/**
 * Two cells with 3 motion groups in total, as in the example of the plan:
 * "cell" has a physical UR10e and a virtual KUKA, "welding" a virtual ABB.
 */
export const THINGS: NovaThings = {
  cells: [
    {
      name: "cell",
      description: "Assembly line",
      controllers: [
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
        {
          name: "kuka",
          manufacturer: "KUKA",
          model: "KUKA_KR6",
          isVirtual: true,
          motionGroups: [{ id: "0@kuka", model: "KUKA_KR6", tcps: [] }],
        },
      ],
    },
    {
      name: "welding",
      controllers: [
        {
          name: "abb",
          manufacturer: "ABB",
          model: "ABB_1200",
          isVirtual: true,
          motionGroups: [
            { id: "0@abb", model: "ABB_1200", tcps: [{ id: "tool0" }] },
          ],
        },
      ],
    },
  ],
}

/** Parts of the search index that Settings may serve */
export const SETTINGS_ENTRIES: SearchIndexEntry[] = [
  {
    id: "backup",
    kind: "page",
    title: { en: "Configuration backup", de: "Konfigurationssicherung" },
    keywords: { en: ["backup"], de: ["Sicherung"] },
    link: "system#backup",
    capability: "can_backup_system",
  },
  {
    id: "cell",
    kind: "details",
    for: "cell",
    title: { en: "Cell", de: "Zelle" },
    link: "cells/{cell}",
  },
  {
    id: "robot",
    kind: "details",
    for: "controller",
    title: { en: "Robot controller", de: "Robotersteuerung" },
    keywords: { en: ["robot"], de: ["Roboter"] },
    link: "cells/{cell}/robots/{controller}",
  },
  {
    id: "motion-group",
    kind: "details",
    for: "motion-group",
    title: { en: "Motion group", de: "Bewegungsgruppe" },
    link: "cells/{cell}/robots/{controller}#{motionGroup}",
  },
  {
    id: "tcp",
    kind: "details",
    for: "tcp",
    title: { en: "TCP" },
    keywords: { en: ["tool center point"] },
    link: "cells/{cell}/robots/{controller}?panel=tcps&motionGroup={motionGroup}&tcp={tcp}",
  },
  {
    id: "clone",
    kind: "action",
    for: "controller",
    title: { en: "Clone robot", de: "Roboter klonen" },
    keywords: { en: ["copy"] },
    link: "cells/{cell}/robots/{controller}?panel=clone",
    capability: "can_manage_controllers",
    icon: "ContentCopyFilled",
  },
  {
    // A page of each cell, as the backup and the signal pages of NovaDeck
    id: "robot-signals",
    kind: "page",
    for: "cell",
    title: { en: "Robot signals", de: "Robotersignale" },
    keywords: { en: ["I/O", "inputs", "outputs"], de: ["Eingänge"] },
    link: "cells/{cell}/io/robot-signals",
  },
]

/** The example of the plan for Robot Pad */
const ROBOT_PAD_ENTRIES: SearchIndexEntry[] = [
  {
    id: "jog",
    kind: "action",
    for: "motion-group",
    title: { en: "Jog", de: "Verfahren" },
    keywords: { en: ["jogging", "move"], de: ["joggen", "bewegen"] },
    link: "?motionGroup={motionGroup}",
    capability: Capability.CAN_OPERATE_CONTROLLERS,
  },
]

/** The example of the plan for the test app "robot wiki" */
const ROBOT_WIKI_ENTRIES: SearchIndexEntry[] = [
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
]

/** The entries of each app that serves a search index, by the id of the app */
const ENTRIES_OF_APP = new Map([
  ["settings", SETTINGS_ENTRIES],
  ["robot-pad", ROBOT_PAD_ENTRIES],
  ["robot-wiki", ROBOT_WIKI_ENTRIES],
])

/** The search index file with the entries */
const fileOf = (entries: SearchIndexEntry[]) => ({ version: 1, entries })

export const SETTINGS_FILE = fileOf(SETTINGS_ENTRIES)

/** The files by their address: the apps of `appsFor` in the cells "cell" and "welding" */
export const FILES: Record<string, unknown> = {
  "/settings/search-index.json": SETTINGS_FILE,
  "/cell/robot-pad/search-index.json": fileOf(ROBOT_PAD_ENTRIES),
  "/welding/robot-pad/search-index.json": fileOf(ROBOT_PAD_ENTRIES),
  "/cell/robot-wiki/search-index.json": fileOf(ROBOT_WIKI_ENTRIES),
}

/** A fetch that answers with the files, and 404 for every other address */
export function fakeFetch(files: Record<string, unknown> = FILES) {
  return vi.fn<FetchFunction>(async (url) => {
    const isKnown = Object.hasOwn(files, url)
    return {
      ok: isKnown,
      status: isKnown ? 200 : 404,
      headers: {
        get: (name: string) =>
          name.toLowerCase() === "content-type" && isKnown
            ? "application/json"
            : null,
      },
      text: async () => (isKnown ? JSON.stringify(files[url]) : "Not found"),
    }
  })
}

/** A fetch that answers only when the test calls `answer` */
export function pendingFetch(files: Record<string, unknown> = FILES) {
  const answers: (() => void)[] = []
  const answering = fakeFetch(files)
  const fetch = vi.fn<FetchFunction>(
    (url, init) =>
      new Promise((resolve) => {
        answers.push(() => resolve(answering(url, init)))
      }),
  )
  return {
    fetch,
    answer: () => {
      for (const answer of answers.splice(0)) answer()
    },
  }
}

/** The apps of the two cells, with the installed robot wiki in "cell" */
export function appsFor(
  session: NovaSession = NO_AUTH,
  options: Partial<NovaAppsOptions> = {},
): NovaApp[] {
  return novaApps({
    cells: THINGS.cells,
    installedApps: { cell: [{ name: "robot-wiki", app_icon: "app_icon.svg" }] },
    session,
    ...options,
  })
}

/** The entries of each app that serves a search index */
export function indexesOf(apps: readonly NovaApp[]): SearchIndexes {
  return new Map(apps.map((app) => [app.key, ENTRIES_OF_APP.get(app.id) ?? []]))
}

/** The items of every app that the user may open, in English */
export function itemsFor(
  session: NovaSession = NO_AUTH,
  { things = THINGS, language = "en" } = {},
) {
  const apps = appsFor(session, { cells: things.cells })
  return searchItems({
    apps,
    indexes: indexesOf(apps),
    things,
    session,
    language,
  })
}

import { vi } from "vitest"
import { type NovaApp, type NovaAppsOptions, novaApps } from "../apps/novaApps"
import type { FetchFunction } from "../fetch"
import type { NovaSession } from "../rights/appAccess"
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
 * Two cells with 3 motion groups in total: "cell" has a physical UR10e and a
 * virtual KUKA, "welding" a virtual ABB.
 */
export const THINGS: NovaThings = {
  cells: [
    {
      name: "cell",
      controllers: [
        {
          name: "ur10e",
          manufacturer: "Universal Robots",
          model: "UniversalRobots_UR10e",
          ip: "192.168.1.20",
          isVirtual: false,
          motionGroups: [
            { id: "0@ur10e", tcps: [{ id: "tcp_gripper", name: "Gripper" }] },
          ],
        },
        {
          name: "kuka",
          manufacturer: "KUKA",
          isVirtual: true,
          motionGroups: [{ id: "0@kuka" }],
        },
      ],
    },
    {
      name: "welding",
      controllers: [
        {
          name: "abb",
          manufacturer: "ABB",
          isVirtual: true,
          motionGroups: [{ id: "0@abb" }],
        },
      ],
    },
  ],
}

/** The file that Robot Pad serves (`public/search-index.json`, 2026-11-27) */
export const ROBOT_PAD_FILE = {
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
export const ROBOT_WIKI_FILE = {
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

/** Parts of the search index of Settings */
export const SETTINGS_FILE = {
  version: 1,
  entries: [
    {
      id: "backup",
      kind: "page",
      title: { en: "Configuration backup", de: "Konfigurationssicherung" },
      keywords: { en: ["backup"], de: ["Sicherung"] },
      link: "system#backup",
      capability: "can_backup_system",
    },
    {
      id: "controller",
      kind: "details",
      for: "controller",
      title: { en: "Robot controller", de: "Robotersteuerung" },
      link: "cells/{cell}/robots/{controller}",
    },
  ],
}

/** The files by their address: the apps of `appsFor` in the cells "cell" and "welding" */
export const FILES: Record<string, unknown> = {
  "/settings/search-index.json": SETTINGS_FILE,
  "/cell/robot-pad/search-index.json": ROBOT_PAD_FILE,
  "/welding/robot-pad/search-index.json": ROBOT_PAD_FILE,
  "/cell/robot-wiki/search-index.json": ROBOT_WIKI_FILE,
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

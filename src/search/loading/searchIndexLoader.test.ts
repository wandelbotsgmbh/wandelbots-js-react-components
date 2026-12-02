import { afterEach, describe, expect, it, vi } from "vitest"
import { type NovaApp, novaApps } from "../apps/novaApps"
import type { FetchFunction } from "../fetch"
import type { SearchIndexProblem } from "../format/checkSearchIndex"
import { createSearchIndexLoader } from "./searchIndexLoader"
import type { NovaSession } from "../rights/appAccess"

const NO_AUTH: NovaSession = { session_id: "default", capabilities: [] }

/** The search index of the plan for the robot wiki */
const ROBOT_WIKI = {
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

const START_PAGE = "<!doctype html><html><body>Robot Pad</body></html>"

type Answer =
  | { status?: number; body: string; type?: string | null }
  | "network error"

/**
 * A server with the given answers. Every other address answers 404 with an
 * HTML page, as the test instance does.
 */
function server(answers: Record<string, Answer>) {
  const asked: string[] = []
  const headers: unknown[] = []
  const fetch: FetchFunction = async (url, init) => {
    asked.push(url)
    headers.push(init?.headers)
    const answer = answers[url] ?? {
      status: 404,
      body: "<html><body>404 Not Found</body></html>",
      type: "text/html",
    }
    if (answer === "network error") throw new TypeError("Failed to fetch")
    const type = answer.type === undefined ? "application/json" : answer.type
    return new Response(answer.body, {
      status: answer.status ?? 200,
      headers: type === null ? {} : { "content-type": type },
    })
  }
  return { fetch, asked, headers }
}

function apps(installed: string[] = []): NovaApp[] {
  return novaApps({
    cells: [{ name: "cell" }],
    installedApps: { cell: installed.map((name) => ({ name })) },
    session: NO_AUTH,
  })
}

function loaderOf(answers: Record<string, Answer>) {
  const { fetch, asked, headers } = server(answers)
  const warnings: {
    message: string
    problems: readonly SearchIndexProblem[]
  }[] = []
  const loader = createSearchIndexLoader({
    fetch,
    warn: (message, problems) => warnings.push({ message, problems }),
  })
  return { loader, asked, headers, warnings }
}

const json = (data: unknown) => ({ body: JSON.stringify(data) })

describe("createSearchIndexLoader", () => {
  it("asks nothing until the caller asks", () => {
    const { asked } = loaderOf({})

    expect(asked).toEqual([])
  })

  it("asks each app that has a search index, once, for JSON", async () => {
    const { loader, asked, headers } = loaderOf({
      "/cell/robot-wiki/search-index.json": json(ROBOT_WIKI),
    })

    const indexes = await loader.load(apps(["robot-wiki"]))

    expect(asked).toEqual([
      "/store/search-index.json",
      "/settings/search-index.json",
      "/cell/robot-pad/search-index.json",
      "/cell/signals/search-index.json",
      "/cell/robot-wiki/search-index.json",
    ])
    expect(headers[0]).toEqual({ Accept: "application/json" })
    expect(indexes.get("cell/robot-wiki")).toEqual(ROBOT_WIKI.entries)
    expect(indexes.get("settings")).toEqual([])
    // Documentation and the NOVA API have no search index
    expect(indexes.has("docs")).toBe(false)
  })

  it("keeps the answers until the page loads again", async () => {
    const { loader, asked } = loaderOf({
      "/cell/robot-wiki/search-index.json": json(ROBOT_WIKI),
    })
    const list = apps(["robot-wiki"])

    await Promise.all([loader.load(list), loader.load(list)])
    const again = await loader.load(list)

    expect(asked).toHaveLength(5)
    expect(again.get("cell/robot-wiki")).toEqual(ROBOT_WIKI.entries)
  })

  it("asks a new app when it is in the list", async () => {
    const { loader, asked } = loaderOf({})

    await loader.load(apps())
    await loader.load(apps(["robot-wiki"]))

    expect(asked.at(-1)).toBe("/cell/robot-wiki/search-index.json")
    expect(asked).toHaveLength(5)
  })

  it("does not ask the app that it skips", async () => {
    const { loader, asked } = loaderOf({})

    const indexes = await loader.load(apps(), { skipIndexOf: "settings" })

    expect(asked).not.toContain("/settings/search-index.json")
    expect(indexes.has("settings")).toBe(false)
  })

  it("asks nothing for an app without a search index", async () => {
    const { loader, asked } = loaderOf({})
    const docs = apps().find(({ id }) => id === "docs")

    expect(docs && (await loader.entriesOf(docs))).toEqual([])
    expect(asked).toEqual([])
  })
})

describe("createSearchIndexLoader: how long it keeps an answer", () => {
  const WIKI = "/cell/robot-wiki/search-index.json"
  const wikiEntries = (
    indexes: Map<string, unknown> | ReadonlyMap<string, unknown>,
  ) => indexes.get("cell/robot-wiki")
  const askedWiki = (asked: string[]) => asked.filter((url) => url === WIKI)

  afterEach(() => {
    vi.useRealTimers()
  })

  it("keeps a file until the page loads again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const answers: Record<string, Answer> = { [WIKI]: json(ROBOT_WIKI) }
    const { loader, asked } = loaderOf(answers)
    const list = apps(["robot-wiki"])
    await loader.load(list)

    answers[WIKI] = json({ version: 1, entries: [] })
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(wikiEntries(await loader.load(list))).toEqual(ROBOT_WIKI.entries)
    expect(askedWiki(asked)).toHaveLength(1)
  })

  it.each<[string, Answer]>([
    ["a network error", "network error"],
    ["500", { status: 500, body: '{"error":"x"}' }],
    ["503", { status: 503, body: "Service Unavailable", type: "text/plain" }],
    ["401", { status: 401, body: "", type: null }],
    ["403", { status: 403, body: "", type: null }],
  ])("asks again at the next opening after a failed request: %s", async (_, failure) => {
    // For example an app that still starts after its installation
    const answers: Record<string, Answer> = { [WIKI]: failure }
    const { loader, asked, warnings } = loaderOf(answers)
    const list = apps(["robot-wiki"])
    expect(wikiEntries(await loader.load(list))).toEqual([])

    answers[WIKI] = json(ROBOT_WIKI)
    expect(wikiEntries(await loader.load(list))).toEqual(ROBOT_WIKI.entries)
    expect(askedWiki(asked)).toHaveLength(2)
    expect(warnings).toEqual([])
  })

  it.each<[string, Answer]>([
    ["404", { status: 404, body: "<html>Not found</html>", type: "text/html" }],
    ["its start page", { body: START_PAGE, type: "text/html; charset=utf-8" }],
  ])("keeps no file for 60 seconds: %s", async (_, noFile) => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const answers: Record<string, Answer> = { [WIKI]: noFile }
    const { loader, asked } = loaderOf(answers)
    const list = apps(["robot-wiki"])
    await loader.load(list)

    answers[WIKI] = json(ROBOT_WIKI)
    vi.advanceTimersByTime(59_999)
    expect(wikiEntries(await loader.load(list))).toEqual([])
    vi.advanceTimersByTime(1)
    expect(wikiEntries(await loader.load(list))).toEqual(ROBOT_WIKI.entries)
    expect(askedWiki(asked)).toHaveLength(2)
  })
})

describe("createSearchIndexLoader: an app without the file", () => {
  it.each<[string, Answer]>([
    [
      "404 with an HTML page, as on the test instance",
      { status: 404, body: "<html>Not found</html>", type: "text/html" },
    ],
    ["404 without a body", { status: 404, body: "", type: null }],
    ["500", { status: 500, body: '{"error":"x"}' }],
    ["a network error", "network error"],
    [
      "its start page, status 200",
      { body: START_PAGE, type: "text/html; charset=utf-8" },
    ],
    ["its start page without a content type", { body: START_PAGE, type: null }],
    ["its start page as text", { body: START_PAGE, type: "text/plain" }],
    ["an empty answer", { body: "" }],
  ])("has no entries and no warning: %s", async (_, answer) => {
    const { loader, warnings } = loaderOf({
      "/cell/robot-pad/search-index.json": answer,
    })

    const indexes = await loader.load(apps())

    expect(indexes.get("cell/robot-pad")).toEqual([])
    expect(warnings).toEqual([])
  })
})

describe("createSearchIndexLoader: a file with problems", () => {
  it("gives the correct entries, and one warning for the app", async () => {
    const wrong = { ...ROBOT_WIKI.entries[0], id: "wrong", link: "/elsewhere" }
    const { loader, warnings } = loaderOf({
      "/cell/robot-wiki/search-index.json": json({
        version: 1,
        entries: [...ROBOT_WIKI.entries, wrong, { ...wrong, id: "wrong-too" }],
      }),
    })

    const indexes = await loader.load(apps(["robot-wiki"]))
    await loader.load(apps(["robot-wiki"]))

    expect(indexes.get("cell/robot-wiki")).toEqual(ROBOT_WIKI.entries)
    expect(warnings).toHaveLength(1)
    expect(warnings[0]?.message).toBe(
      "The search index /cell/robot-wiki/search-index.json has 2 wrong entries: they are left out.",
    )
    expect(warnings[0]?.problems.map(({ at }) => at)).toEqual([
      "entries[2].link",
      "entries[3].link",
    ])
  })

  it("gives no entries, and one warning, for a JSON that is wrong as a whole", async () => {
    const { loader, warnings } = loaderOf({
      "/cell/robot-wiki/search-index.json": json({ version: 2, entries: [] }),
      "/cell/robot-pad/search-index.json": json(["jog"]),
    })

    const indexes = await loader.load(apps(["robot-wiki"]))

    expect(indexes.get("cell/robot-wiki")).toEqual([])
    expect(indexes.get("cell/robot-pad")).toEqual([])
    expect(warnings.map(({ message }) => message).sort()).toEqual([
      "The search index /cell/robot-pad/search-index.json does not follow the format: it gives no entries.",
      "The search index /cell/robot-wiki/search-index.json does not follow the format: it gives no entries.",
    ])
  })

  it("leaves out {cell} without a for in the file of a system app, not of a cell app", async () => {
    const cellPage = {
      id: "cell",
      kind: "page",
      title: { en: "Cell" },
      link: "cells/{cell}",
    }
    const file = json({ version: 1, entries: [cellPage] })
    const { loader, warnings } = loaderOf({
      "/settings/search-index.json": file,
      "/cell/robot-pad/search-index.json": file,
    })

    const indexes = await loader.load(apps())

    expect(indexes.get("settings")).toEqual([])
    expect(indexes.get("cell/robot-pad")).toEqual([cellPage])
    expect(warnings).toHaveLength(1)
  })

  it("warns in the console by default", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { fetch } = server({
      "/store/search-index.json": json({ version: 1 }),
    })

    await createSearchIndexLoader({ fetch }).load(apps())

    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})

import { act, renderHook, waitFor } from "@testing-library/react"
import i18next from "i18next"
import type { ReactNode } from "react"
import { I18nextProvider } from "react-i18next"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import { appsFor, fakeFetch, NO_AUTH, THINGS } from "../__fixtures__/fixtures"
import type { FetchFunction } from "../fetch"
import {
  i18n,
  type NovaSearchItem,
  type NovaThings,
  type UseNovaSearchOptions,
  useNovaSearch,
} from "../index"

function renderSearch(options: Partial<UseNovaSearchOptions> = {}) {
  const fetch = options.fetch ?? fakeFetch()
  const initialProps: UseNovaSearchOptions = {
    isOpen: false,
    query: "",
    apps: appsFor(),
    session: NO_AUTH,
    things: THINGS,
    fetch,
    ...options,
  }
  const view = renderHook(
    (props: UseNovaSearchOptions) => useNovaSearch(props),
    {
      initialProps,
    },
  )
  const rerender = (changes: Partial<UseNovaSearchOptions>) =>
    view.rerender({ ...initialProps, ...changes })
  return { ...view, fetch, rerender }
}

/** The results of each group: its id, and the paths of its results */
function paths(groups: ReturnType<typeof useNovaSearch>["groups"]) {
  return groups.map(({ id, results }) => [
    id,
    results.map(({ item }) => [item.title, ...item.path].join(" › ")),
  ])
}

describe("useNovaSearch", () => {
  it("reads nothing while the search is closed", async () => {
    const { result, fetch, rerender } = renderSearch({ query: "jog" })
    expect(result.current).toEqual({ groups: [], isLoading: false })
    expect(fetch).not.toHaveBeenCalled()

    rerender({ query: "jog", isOpen: true })
    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetch).toHaveBeenCalledTimes(7)
    expect(paths(result.current.groups)).toEqual([
      [
        "actions",
        [
          "Jog › cell › 0@ur10e",
          "Jog › cell › 0@kuka",
          "Jog › welding › 0@abb",
        ],
      ],
    ])
  })

  it("reads nothing again for a new array with the same apps, or a new fetch function", async () => {
    const { result, fetch, rerender } = renderSearch({ isOpen: true })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    const newFetch = fakeFetch()
    rerender({ isOpen: true, apps: appsFor() })
    rerender({ isOpen: true, apps: appsFor(), fetch: newFetch })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetch).toHaveBeenCalledTimes(7)
    expect(newFetch).not.toHaveBeenCalled()
  })

  it("reads the search index of a new app", async () => {
    const { result, fetch, rerender } = renderSearch({ isOpen: true })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    const apps = appsFor(NO_AUTH, {
      installedApps: {
        cell: [{ name: "robot-wiki" }],
        welding: [{ name: "weld-monitor" }],
      },
    })
    rerender({ isOpen: true, apps })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(8))
    expect(fetch).toHaveBeenLastCalledWith(
      "/welding/weld-monitor/search-index.json",
      expect.anything(),
    )
  })

  it("asks again for a search index whose request failed when the search opens again", async () => {
    let isWikiDown = true
    const answering = fakeFetch()
    const fetch = vi.fn<FetchFunction>(async (url, init) => {
      if (isWikiDown && url === "/cell/robot-wiki/search-index.json") {
        throw new TypeError("Failed to fetch")
      }
      return answering(url, init)
    })
    const { result, rerender } = renderSearch({
      isOpen: true,
      query: "wiki",
      fetch,
    })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.groups).toEqual([])

    isWikiDown = false
    rerender({ isOpen: false, query: "wiki" })
    rerender({ isOpen: true, query: "wiki" })
    await waitFor(() =>
      expect(paths(result.current.groups)).toEqual([
        ["pages", ["Robot wiki › cell"]],
      ]),
    )
  })

  it("does not read the search index of the app that shows its own kinds", async () => {
    const { result, fetch } = renderSearch({
      isOpen: true,
      query: "backup",
      skipIndexOf: "settings",
    })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetch).toHaveBeenCalledTimes(6)
    expect(fetch).not.toHaveBeenCalledWith(
      "/settings/search-index.json",
      expect.anything(),
    )
    expect(result.current.groups).toEqual([])
  })

  it("puts the current app first among equal scores, then the current cell", async () => {
    const { result, rerender } = renderSearch({ isOpen: true, query: "jog" })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    rerender({ isOpen: true, query: "jog", currentApp: "welding/robot-pad" })
    expect(paths(result.current.groups)[0]?.[1]).toEqual([
      "Jog › welding › 0@abb",
      "Jog › cell › 0@ur10e",
      "Jog › cell › 0@kuka",
    ])

    rerender({
      isOpen: true,
      query: "jog",
      currentApp: "settings",
      currentCell: "welding",
    })
    expect(paths(result.current.groups)[0]?.[1]).toEqual([
      "Jog › welding › 0@abb",
      "Jog › cell › 0@ur10e",
      "Jog › cell › 0@kuka",
    ])
  })

  it("adds the app's own items as items of the current app, in their groups", async () => {
    const pose: NovaSearchItem = {
      key: "pose:home",
      group: "poses",
      title: "Jog home",
      path: [],
      terms: [],
      href: "/cell/robot-pad/?pose=home",
    }
    const { result } = renderSearch({
      isOpen: true,
      query: "jog",
      currentApp: "cell/robot-pad",
      local: { items: [pose], isLoading: true },
      groups: [{ id: "poses", label: "Poses" }],
    })
    await waitFor(() => expect(result.current.groups).toHaveLength(2))

    // The best result first: "Jog" is the whole title, "Jog home" its start
    expect(paths(result.current.groups)).toEqual([
      [
        "actions",
        [
          "Jog › cell › 0@ur10e",
          "Jog › cell › 0@kuka",
          "Jog › welding › 0@abb",
        ],
      ],
      ["poses", ["Jog home"]],
    ])
    expect(result.current.groups[1]?.results[0]?.item.appKey).toBe(
      "cell/robot-pad",
    )
    // The app still loads some of its items
    expect(result.current.isLoading).toBe(true)
  })

  it("shows the app's items without a query while the query is empty", async () => {
    const attention: NovaSearchItem = {
      key: "attention:kuka",
      group: "needs-attention",
      title: '"kuka" has an error',
      path: ["cell"],
      terms: [],
      href: "/settings/cells/cell/robots/kuka",
    }
    const { result } = renderSearch({
      isOpen: true,
      local: { items: [], itemsWithoutQuery: [attention] },
    })
    expect(paths(result.current.groups)).toEqual([
      ["needs-attention", ['"kuka" has an error › cell']],
    ])
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })

  it("reads the things with loadThings each time the search opens", async () => {
    const loadThings = vi.fn(async (): Promise<NovaThings> => THINGS)
    const { result, rerender } = renderSearch({
      things: undefined,
      loadThings,
      query: "jog",
    })
    expect(loadThings).not.toHaveBeenCalled()

    rerender({ things: undefined, loadThings, query: "jog", isOpen: true })
    await waitFor(() => expect(result.current.groups).toHaveLength(1))
    expect(result.current.groups[0]?.results).toHaveLength(3)
    expect(loadThings).toHaveBeenCalledTimes(1)

    rerender({ things: undefined, loadThings, query: "jog", isOpen: false })
    rerender({ things: undefined, loadThings, query: "jog", isOpen: true })
    // The things of the last time while it reads them again
    expect(result.current.groups[0]?.results).toHaveLength(3)
    await waitFor(() => expect(loadThings).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })

  it("keeps the results without things when loadThings fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { result } = renderSearch({
      isOpen: true,
      query: "pad",
      things: undefined,
      loadThings: () => Promise.reject(new Error("offline")),
    })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(paths(result.current.groups)).toEqual([
      ["pages", ["Robot Pad › cell", "Robot Pad › welding"]],
    ])
    expect(warn).toHaveBeenCalledOnce()
  })

  it("gives the texts of the search indexes in the language of the library, also after a change", async () => {
    const { result } = renderSearch({ isOpen: true, query: "jog" })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(paths(result.current.groups)[0]?.[1]).toContain(
      "Jog › cell › 0@ur10e",
    )

    await act(() => i18n.changeLanguage("de"))
    onTestFinished(async () => {
      await i18n.changeLanguage("en")
    })

    expect(paths(result.current.groups)[0]?.[1]).toEqual([
      "Verfahren › cell › 0@ur10e",
      "Verfahren › cell › 0@kuka",
      "Verfahren › welding › 0@abb",
    ])
  })

  it("uses the i18n of the library, not the one of the app", async () => {
    // The app shows German with its own i18n; the library is in English
    const appI18n = i18next.createInstance()
    await appI18n.init({ lng: "de", resources: {} })
    const { result } = renderHook(
      () =>
        useNovaSearch({
          isOpen: true,
          query: "jog",
          apps: appsFor(),
          session: NO_AUTH,
          things: THINGS,
          fetch: fakeFetch(),
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <I18nextProvider i18n={appI18n}>{children}</I18nextProvider>
        ),
      },
    )

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(paths(result.current.groups)[0]?.[1]).toContain(
      "Jog › cell › 0@ur10e",
    )
  })
})

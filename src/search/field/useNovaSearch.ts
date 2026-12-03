import { useEffect, useMemo, useRef, useState } from "react"
import type { NovaApp } from "../apps/novaApps"
import type { FetchFunction } from "../fetch"
import {
  createSearchIndexLoader,
  type SearchIndexes,
  type SearchIndexLoader,
} from "../loading/searchIndexLoader"
import type { NovaSession } from "../rights/appAccess"
import { searchItems } from "../results/searchItems"
import {
  groupSearchResults,
  groupsWithoutQuery,
} from "../results/searchResults"
import type { SearchGroup, SearchOrder } from "../results/searchTypes"
import type { NovaThings } from "../things/novaThings"
import { useLibraryTranslation } from "../useLibraryTranslation"
import { DEFAULT_SEARCH_GROUPS } from "./searchGroups"
import type {
  LocalSearchItems,
  NovaSearchItem,
  SearchGroupDefinition,
} from "./searchItemTypes"

/** What the search finds, and in which order */
export interface NovaSearchOptions {
  /** The apps that the user may open (`useNovaApps`) */
  readonly apps: readonly NovaApp[]
  /** The session of the user; `undefined` while it loads: then no entry of a search index shows */
  readonly session: NovaSession | undefined
  /**
   * The key of the app that shows the search (`NovaApp.key`, such as
   * "cell/robot-pad"): its results come first among equal scores, and its
   * rows show no app name.
   */
  readonly currentApp?: string
  /** The cell of the page: its results come next among equal scores */
  readonly currentCell?: string
  /** The cells, robot controllers, motion groups and TCPs, when the app has them, as Settings has */
  readonly things?: NovaThings
  /**
   * Reads the things when the app does not give `things`, each time the
   * search opens, such as `() => loadNovaThings({ nova })`. Until they are
   * read, the list shows the results without them.
   */
  readonly loadThings?: () => Promise<NovaThings>
  /**
   * Reads the search indexes, for a server that needs a token. Default: the
   * `fetch` of the browser. The search keeps the answers for as long as the
   * app gives the same function: a file until the page loads again, "no
   * file" for 60 seconds, a failed request not (`createSearchIndexLoader`).
   */
  readonly fetch?: FetchFunction
  /** The app's own items, such as the 11 kinds of the Settings search */
  readonly local?: LocalSearchItems
  /**
   * The groups of the list in their order, with the app's own kinds. Default:
   * `DEFAULT_SEARCH_GROUPS`.
   */
  readonly groups?: readonly SearchGroupDefinition[]
  /** The key of an app whose search index is not read: Settings shows its own kinds inside Settings */
  readonly skipIndexOf?: string
}

/** The options of `useNovaSearch`: what the search finds, whether it is open, and what the user typed */
export interface UseNovaSearchOptions extends NovaSearchOptions {
  /** Whether the search is open: it reads the search indexes and the things only then */
  readonly isOpen: boolean
  /** What the user typed */
  readonly query: string
}

/** What `useNovaSearch` found */
export interface NovaSearch {
  /**
   * The results in groups, the group with the best result first; while the
   * query is empty, the app's items without a query. None while the search
   * is closed.
   */
  readonly groups: readonly SearchGroup<NovaSearchItem>[]
  /** While a search index, the things or the app's own items still load */
  readonly isLoading: boolean
}

/**
 * The system-wide search: when it opens, it reads the search indexes of the
 * apps that it has no answer for (`createSearchIndexLoader`) and the things; it makes the items of the
 * entries, adds the app's own items, and finds and orders the results: the
 * score of the matcher, then the current app, then the current cell, then the
 * order of the groups. The texts of the search indexes are in the language of
 * the library's `i18n`, also when the app has an i18n of its own.
 */
export function useNovaSearch({
  isOpen,
  query,
  apps,
  session,
  currentApp,
  currentCell,
  things,
  loadThings,
  fetch,
  local,
  groups = DEFAULT_SEARCH_GROUPS,
  skipIndexOf,
}: UseNovaSearchOptions): NovaSearch {
  // The library's own `i18n`, not the one of the app: an app calls the hook
  // outside of the parts of the library. The hook runs again when the
  // language changes.
  const { language } = useLibraryTranslation().i18n
  const indexes = useSearchIndexes(apps, { isOpen, fetch, skipIndexOf })
  const loaded = useLoadedThings(
    isOpen,
    things === undefined ? loadThings : undefined,
  )
  const knownThings = things ?? loaded.things

  const entryItems = useMemo(
    () =>
      isOpen
        ? searchItems({
            apps,
            indexes: indexes.indexes,
            things: knownThings,
            session,
            language,
            skipIndexOf,
          })
        : [],
    [
      isOpen,
      apps,
      indexes.indexes,
      knownThings,
      session,
      language,
      skipIndexOf,
    ],
  )
  const ownItems = useMemo(
    () => itemsOfApp(local?.items, currentApp),
    [local?.items, currentApp],
  )
  const ownItemsWithoutQuery = useMemo(
    () => itemsOfApp(local?.itemsWithoutQuery, currentApp),
    [local?.itemsWithoutQuery, currentApp],
  )
  const order = useMemo<SearchOrder>(
    () => ({ currentApp, currentCell, groupOrder: groups.map(({ id }) => id) }),
    [currentApp, currentCell, groups],
  )

  const resultGroups = useMemo(() => {
    if (!isOpen) return []
    if (query.trim() === "") {
      return groupsWithoutQuery(ownItemsWithoutQuery, order)
    }
    // The own items first: they stay first among results that are equal in
    // everything
    const items: NovaSearchItem[] = [...ownItems, ...entryItems]
    return groupSearchResults(query, items, order)
  }, [isOpen, query, ownItems, ownItemsWithoutQuery, entryItems, order])

  return {
    groups: resultGroups,
    isLoading:
      isOpen &&
      (indexes.isLoading || loaded.isLoading || (local?.isLoading ?? false)),
  }
}

/** The items of the app itself: they have the key of the current app */
function itemsOfApp(
  items: readonly NovaSearchItem[] | undefined,
  currentApp: string | undefined,
): NovaSearchItem[] {
  return (items ?? []).map((item) =>
    item.appKey === undefined && currentApp !== undefined
      ? { ...item, appKey: currentApp }
      : item,
  )
}

const NO_INDEXES: SearchIndexes = new Map()

/** The `fetch` of the browser, read at each call: a test can replace it */
const browserFetch: FetchFunction = (url, init) => globalThis.fetch(url, init)

const loaders = new WeakMap<FetchFunction, SearchIndexLoader>()

/** One loader for each `fetch` function: it keeps the answers (`createSearchIndexLoader`) */
function searchIndexLoaderFor(fetch: FetchFunction): SearchIndexLoader {
  let loader = loaders.get(fetch)
  if (!loader) {
    loader = createSearchIndexLoader({ fetch })
    loaders.set(fetch, loader)
  }
  return loader
}

/**
 * The entries of the search index of each app, read while the search is
 * open. The apps are compared by their keys and addresses, so that a new
 * array with the same apps reads nothing again.
 */
function useSearchIndexes(
  apps: readonly NovaApp[],
  {
    isOpen,
    fetch,
    skipIndexOf,
  }: { isOpen: boolean; fetch?: FetchFunction; skipIndexOf?: string },
): { indexes: SearchIndexes; isLoading: boolean } {
  const key = [
    skipIndexOf ?? "",
    ...apps.map(({ key, searchIndexUrl }) => `${key} ${searchIndexUrl ?? ""}`),
  ].join("\n")
  const [asked, setAsked] = useState({ key, apps, skipIndexOf })
  if (asked.key !== key) setAsked({ key, apps, skipIndexOf })
  const [answer, setAnswer] = useState<{
    key: string
    indexes: SearchIndexes
  }>()

  // The function of the last render; a new function alone reads nothing again
  const fetchRef = useRef(fetch)
  useEffect(() => {
    fetchRef.current = fetch
  })

  useEffect(() => {
    if (!isOpen) return
    let isLatest = true
    const loader = searchIndexLoaderFor(fetchRef.current ?? browserFetch)
    void loader
      .load(asked.apps, { skipIndexOf: asked.skipIndexOf })
      .then((indexes) => {
        if (isLatest) setAnswer({ key: asked.key, indexes })
      })
    return () => {
      isLatest = false
    }
  }, [isOpen, asked])

  return {
    indexes: answer?.indexes ?? NO_INDEXES,
    isLoading: answer?.key !== asked.key,
  }
}

/** The things that `loadThings` reads each time the search opens; the last ones while it reads */
function useLoadedThings(
  isOpen: boolean,
  loadThings: (() => Promise<NovaThings>) | undefined,
): { things?: NovaThings; isLoading: boolean } {
  const [state, setState] = useState<{
    things?: NovaThings
    isLoading: boolean
  }>({ isLoading: false })

  const loadRef = useRef(loadThings)
  useEffect(() => {
    loadRef.current = loadThings
  })
  const hasLoader = loadThings !== undefined

  useEffect(() => {
    const load = loadRef.current
    if (!isOpen || !hasLoader || !load) return
    let isLatest = true
    setState((state) => ({ ...state, isLoading: true }))
    load().then(
      (things) => {
        if (isLatest) setState({ things, isLoading: false })
      },
      (error: unknown) => {
        console.warn("Failed to read the NOVA things for the search:", error)
        if (isLatest) setState((state) => ({ ...state, isLoading: false }))
      },
    )
    return () => {
      isLatest = false
    }
  }, [isOpen, hasLoader])

  return { things: state.things, isLoading: hasLoader && state.isLoading }
}

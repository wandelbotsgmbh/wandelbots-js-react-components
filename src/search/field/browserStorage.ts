import {
  addRecentSearch,
  type RecentSearchesStorage,
  readRecentSearches,
} from "../results/recentSearches"

/**
 * The `localStorage` of the browser, or none: a sandboxed frame or a browser
 * with blocked site data throws when a script reads it, and a server has
 * none.
 */
function browserStorage(): RecentSearchesStorage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

/** The recent searches of this browser, the last one first */
export function readBrowserRecentSearches(): string[] {
  const storage = browserStorage()
  return storage ? readRecentSearches(storage) : []
}

/** Adds a search that opened a result, and returns all recent searches */
export function addBrowserRecentSearch(query: string): string[] {
  const storage = browserStorage()
  return storage ? addRecentSearch(storage, query) : []
}

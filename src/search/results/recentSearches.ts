/** Where the recent searches are kept: `localStorage` fits */
export interface RecentSearchesStorage {
  /** The stored text of a key, or `null` */
  getItem(key: string): string | null
  /** Stores the text of a key */
  setItem(key: string, value: string): void
}

/** Where the recent searches are kept, and how many */
export interface RecentSearchesOptions {
  /**
   * The key in the storage. All NOVA apps are on one host, so with the same
   * key they share the recent searches.
   */
  readonly key?: string
  /** How many it keeps. Default: 5. */
  readonly max?: number
  /** Reports a storage that fails. Default: `console.warn`. */
  readonly warn?: (message: string, error: unknown) => void
}

const STORAGE_KEY = "nova-recent-searches"
const MAX_RECENT_SEARCHES = 5

/**
 * The last searches that opened a result, the last one first. Only in this
 * browser: the list shows them while the field is empty.
 */
export function readRecentSearches(
  storage: RecentSearchesStorage,
  {
    key = STORAGE_KEY,
    max = MAX_RECENT_SEARCHES,
    warn = defaultWarn,
  }: RecentSearchesOptions = {},
): string[] {
  try {
    const stored: unknown = JSON.parse(storage.getItem(key) ?? "[]")
    return Array.isArray(stored)
      ? stored
          .filter((entry): entry is string => typeof entry === "string")
          .slice(0, max)
      : []
  } catch (error) {
    warn("Failed to read the recent searches:", error)
    return []
  }
}

/** Adds a search that opened a result, as the first one, and returns all. */
export function addRecentSearch(
  storage: RecentSearchesStorage,
  query: string,
  options: RecentSearchesOptions = {},
): string[] {
  const {
    key = STORAGE_KEY,
    max = MAX_RECENT_SEARCHES,
    warn = defaultWarn,
  } = options
  const search = query.trim()
  if (search === "") return readRecentSearches(storage, options)

  const recent = [
    search,
    ...readRecentSearches(storage, options).filter(
      (entry) => entry.toLowerCase() !== search.toLowerCase(),
    ),
  ].slice(0, max)
  try {
    storage.setItem(key, JSON.stringify(recent))
  } catch (error) {
    warn("Failed to save the recent searches:", error)
  }
  return recent
}

function defaultWarn(message: string, error: unknown) {
  console.warn(message, error)
}

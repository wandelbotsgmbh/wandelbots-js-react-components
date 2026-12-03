import type { NovaApp } from "../apps/novaApps"
import type {
  SearchEntryFor,
  SearchEntryKind,
  SearchIndexEntry,
} from "../format/searchIndex"
import type { SearchMatch, SearchTerm } from "./matchSearch"

/**
 * The groups of the result list, by kind, in their order: groups with equally
 * good results show in this order. A `page` entry is in "pages", also with a
 * `for`; a `details` entry is in the group of its thing ("cells",
 * "controllers", "motion-groups", "tcps"); an `action` entry in "actions"; a
 * `search` entry in "searches". An app adds its own kinds as groups of its
 * own (`SearchOrder.groupOrder`).
 */
export const SEARCH_GROUPS = [
  "pages",
  "actions",
  "cells",
  "controllers",
  "motion-groups",
  "tcps",
  "searches",
] as const

/** A group of the result list, by the kind of its items: one of `SEARCH_GROUPS` */
export type SearchGroupId = (typeof SEARCH_GROUPS)[number]

/**
 * A result before the search: what the matcher reads, what the row shows and
 * where it leads. `searchItems` makes them from the search indexes; an app
 * can add its own kinds with the same fields.
 */
export interface SearchItem {
  /** Unique among all items */
  readonly key: string
  /** Its group in the result list: one of `SEARCH_GROUPS`, or a kind of the app */
  readonly group: string
  /** What the row shows as its title */
  readonly title: string
  /**
   * What the row shows as the place of the item: its cell (only when there
   * are two or more cells) and the things above it.
   */
  readonly path: readonly string[]
  /** What the search finds it by besides its title */
  readonly terms: readonly SearchTerm[]
  /**
   * What narrows a search but finds nothing alone, as the path in the
   * matcher: the cell, the things above it, its app. Without it, `path`.
   */
  readonly context?: readonly string[]
  /** Where it leads. It only opens a page: nothing starts from the search. */
  readonly href: string
  /** Opens in a new tab */
  readonly openInNewTab?: boolean
  /** The cell that it is in: the items of the current cell come first */
  readonly cell?: string
  /** The key of its app (`NovaApp.key`): the items of the current app come first */
  readonly appKey?: string
  /** The name of its app, for the row */
  readonly appName?: string
  /** What the row shows after its path: the manufacturer and the model of a robot controller */
  readonly details?: readonly string[]
  /** The name of an icon of `@wandelbots/icons`; without it, the row shows the icon of its group */
  readonly icon?: string
  /**
   * Only for a `search` entry: the address with `{query}` in it. The item
   * shows when the first word of the search finds one of its terms (the
   * keywords of the entry), not its title; the rest of the search fills
   * `{query}`.
   */
  readonly queryHref?: string
  /** Only for a result of a `search` entry: the rest of the search, which fills `{query}` */
  readonly query?: string
}

/** An item that `searchItems` made from an entry of a search index */
export interface EntrySearchItem extends SearchItem {
  /** The group of the kind of the entry */
  readonly group: SearchGroupId
  /** The app of the search index */
  readonly app: NovaApp
  /** The key of its app (`NovaApp.key`) */
  readonly appKey: string
  /** The name of its app, in the language of the texts */
  readonly appName: string
  /** The entry of the search index */
  readonly entry: SearchIndexEntry
  /** The kind of the entry */
  readonly kind: SearchEntryKind
  /** The kind of the thing of the item, when the entry has a `for` */
  readonly for?: SearchEntryFor
}

/** An item that the search found */
export interface SearchResult<T extends SearchItem = SearchItem> {
  /** For a `search` entry: the item with its title and its link for this search */
  readonly item: T
  /** How the matcher found it: its score and what the row marks */
  readonly match: SearchMatch
  /** The score of the matcher */
  readonly score: number
}

/** The results of one group, the best first */
export interface SearchGroup<T extends SearchItem = SearchItem> {
  /** The id of the group: one of `SEARCH_GROUPS`, or a kind of the app */
  readonly id: string
  /** The results of the group, the best first */
  readonly results: SearchResult<T>[]
}

/** What comes first among results with the same score */
export interface SearchOrder {
  /** The key of the app that shows the search: its results first */
  readonly currentApp?: string
  /** The cell of the page: its results next */
  readonly currentCell?: string
  /** The order of the groups. Default: `SEARCH_GROUPS`. A group not in it comes last. */
  readonly groupOrder?: readonly string[]
}

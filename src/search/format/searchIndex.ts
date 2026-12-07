/**
 * The search index, version 1: the search entries that a NOVA app offers to
 * the system-wide search. Every app serves it as `search-index.json` in its
 * root. The JSON schema `src/search/search-index.v1.schema.json` of this repo
 * is the only source of the format (the library exports it as
 * `@wandelbots/wandelbots-js-react-components/search-index.v1.schema.json`);
 * these types follow it.
 */

/** The name of the file in the root of every app */
export const SEARCH_INDEX_FILE = "search-index.json"

/** The version of the format that this library reads */
export const SEARCH_INDEX_VERSION = 1

/**
 * A language: two small letters, and optionally a dash and two capital
 * letters, such as "en", "de" or "de-CH".
 */
export type LanguageCode = string

/** A text per language. English is required; a missing language shows the English text. */
export interface LanguageText {
  /** The English text, which every text has */
  readonly en: string
  /** The text in another language, such as "de" */
  readonly [language: LanguageCode]: string
}

/** Search words per language. The search finds an entry by the words of every language. */
export type LanguageWords = Readonly<Record<LanguageCode, readonly string[]>>

/**
 * - `page`: a page or a card of the app. With `for`, a page or a card in the
 *   context of each thing, such as the backup of each cell: the result shows
 *   its title, and the thing in its path.
 * - `details`: the page of a thing itself: a cell, a robot controller, a
 *   motion group or a TCP. It needs `for`. The result shows the name of the
 *   thing as its title.
 * - `action`: opens what a button of the app opens. Nothing starts from the
 *   search; the page decides whether it can do the action.
 * - `search`: gives the text of the user to the app. It shows when the first
 *   word of the search matches one of its keywords (not its title), so it
 *   needs keywords.
 */
export type SearchEntryKind = "page" | "details" | "action" | "search"

/**
 * What an entry needs. Without it: one result per app (one per cell for a cell
 * app). `cell`: one result per cell (for a system app). `controller`,
 * `motion-group`, `tcp`: one result per robot controller, motion group or TCP.
 * A `details` entry needs it.
 */
export type SearchEntryFor = "cell" | "controller" | "motion-group" | "tcp"

/** The placeholders of a link, each filled URL-encoded */
export const LINK_PLACEHOLDERS = [
  "cell",
  "controller",
  "motionGroup",
  "tcp",
  "query",
] as const

/** A placeholder of a link, such as `motionGroup` for `{motionGroup}` */
export type LinkPlaceholder = (typeof LINK_PLACEHOLDERS)[number]

/** The fields of every entry of a search index */
export interface SearchEntryFields {
  /** Unique in the file. Recent searches and tests use it. */
  readonly id: string
  /** What the row shows, per language */
  readonly title: LanguageText
  /** The words that find the entry, in every language */
  readonly keywords?: LanguageWords
  /**
   * Relative to the URL of the app; it stays inside the app. Placeholders:
   * `{cell}`, `{controller}`, `{motionGroup}`, `{tcp}`, `{query}`.
   */
  readonly link: string
  /** The result shows only for a user with this capability, such as `can_operate_controllers` */
  readonly capability?: string
  /** The name of an icon of `@wandelbots/icons`, such as `OpeninNewFilled` */
  readonly icon?: string
}

/** A page or an action, optionally for each cell, robot controller, motion group or TCP */
export interface PageOrActionEntry extends SearchEntryFields {
  /** A page or a card, or what a button of the app opens */
  readonly kind: "page" | "action"
  /** One result per thing of this kind; without it, one per app */
  readonly for?: SearchEntryFor
}

/** The page of a thing itself: it needs `for` */
export interface DetailsEntry extends SearchEntryFields {
  /** The page of a thing itself */
  readonly kind: "details"
  /** The kind of the thing: one result per thing */
  readonly for: SearchEntryFor
}

/**
 * Gives the text of the user to the app: its link has `{query}`, it has no
 * `for`, and it needs keywords
 */
export interface SearchKindEntry extends SearchEntryFields {
  /** Gives the text of the user to the app */
  readonly kind: "search"
  /** A search entry has no `for` */
  readonly for?: never
  /** At least one language, each with at least one word: the entry shows only by its keywords */
  readonly keywords: LanguageWords
}

/** An entry of a search index */
export type SearchIndexEntry =
  | PageOrActionEntry
  | DetailsEntry
  | SearchKindEntry

/** The file `search-index.json` */
export interface SearchIndex {
  /** Optional, for editors */
  readonly $schema?: string
  /** The version of the format: 1 */
  readonly version: typeof SEARCH_INDEX_VERSION
  /** The entries, at most 500 */
  readonly entries: readonly SearchIndexEntry[]
}

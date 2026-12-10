import type { ReactNode } from "react"
import type { LanguageText } from "../format/searchIndex"
import type { SearchItem } from "../results/searchTypes"

/**
 * The tile behind the icon of a row: neutral, primary for what does
 * something, red and orange for what needs attention.
 */
export type SearchIconTone = "neutral" | "primary" | "error" | "warning"

/**
 * The color of a status chip: a color of the status chips of HUI
 * (`@wandelbots/hui`), such as "success" or "error". Another name, such as
 * "default", shows the neutral chip.
 */
export type SearchStatusColor =
  | "default"
  | "primary"
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "error"
  | (string & {})

/** A chip on the right of a row, such as the status of a robot controller */
export interface SearchItemStatus {
  /** The color of the chip */
  readonly color: SearchStatusColor
  /** The text of the chip, such as "Connected" */
  readonly text: string
}

/**
 * What only the app can give an item of its own kinds, such as the 11 kinds
 * of the Settings search: React parts, and what happens before the link
 * opens. The items of the search indexes have none of it: their icon is a
 * name (`SearchItem.icon`).
 */
export interface SearchItemUi {
  /** The icon of the row; it wins over the icon name of the item */
  readonly icon?: ReactNode
  /** The tile behind the icon; without it, the one of the group */
  readonly iconTone?: SearchIconTone
  /** A chip on the right of the row */
  readonly status?: SearchItemStatus
  /** A short text on the right of the row, when it has no status */
  readonly meta?: string
  /**
   * What has to happen right before the link opens, in the click or the key
   * press, as the button of the page does it
   */
  readonly onOpen?: () => void
}

/**
 * An item of the result list: an item of a search index (`searchItems`), or
 * an item of the app's own kinds with `ui`.
 */
export interface NovaSearchItem extends SearchItem {
  /** The React parts of an item of the app's own kinds */
  readonly ui?: SearchItemUi
}

/**
 * The app's own items, such as the robots and the signals that Settings
 * knows. They are items of the current app: without an `appKey`, the search
 * gives them the key of the current app, so that they come first among equal
 * scores, and their rows show no app name.
 */
export interface LocalSearchItems {
  /** What the search finds */
  readonly items: readonly NovaSearchItem[]
  /** What the list shows while the field is empty, below the recent searches: what needs attention */
  readonly itemsWithoutQuery?: readonly NovaSearchItem[]
  /** While the app still loads some of them: the list shows the others already */
  readonly isLoading?: boolean
}

/** A group of the result list: the core kinds, or a kind of the app */
export interface SearchGroupDefinition {
  /** The `group` of its items */
  readonly id: string
  /**
   * The name of the group: a text in the language of the page, or a text per
   * language. Without it, the text of the library for a core kind, else the id.
   */
  readonly label?: string | LanguageText
  /** The icon of its rows that have no icon of their own */
  readonly icon?: ReactNode
  /** The tile behind the icons of its rows. Default: neutral. */
  readonly iconTone?: SearchIconTone
}

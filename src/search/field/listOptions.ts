import type { SearchGroup, SearchResult } from "../results/searchTypes"
import type { NovaSearchItem } from "./searchItemTypes"

/** The rows that a group shows before its row "Show all N" */
export const ROWS_PER_GROUP = 4

/**
 * A row of the list that the arrow keys select: a result, the row "Show all
 * N" of a group, or a recent search while the field is empty. While the field
 * is empty, the results are the app's items without a query.
 */
export type SearchListOption =
  | {
      readonly kind: "result"
      readonly key: string
      readonly groupId: string
      readonly result: SearchResult<NovaSearchItem>
    }
  | {
      readonly kind: "showAll"
      readonly key: string
      readonly groupId: string
      readonly count: number
      /** The first row that it shows */
      readonly firstHiddenKey: string
    }
  | { readonly kind: "recent"; readonly key: string; readonly query: string }

/** The rows of the list, in their order: the recent searches first */
export function listOptions({
  query,
  groups,
  recentSearches,
  expandedGroups,
}: {
  query: string
  groups: readonly SearchGroup<NovaSearchItem>[]
  recentSearches: readonly string[]
  /** The ids of the groups that show all their rows */
  expandedGroups: ReadonlySet<string>
}): SearchListOption[] {
  const recent: SearchListOption[] =
    query.trim() === ""
      ? recentSearches.map((search) => ({
          kind: "recent",
          key: `recent:${search}`,
          query: search,
        }))
      : []

  const resultRows = groups.flatMap(({ id, results }) => {
    const firstHidden = expandedGroups.has(id)
      ? undefined
      : results[ROWS_PER_GROUP]
    const shown = firstHidden ? results.slice(0, ROWS_PER_GROUP) : results
    const rows: SearchListOption[] = shown.map((result) => ({
      kind: "result",
      key: resultKey(id, result),
      groupId: id,
      result,
    }))
    if (firstHidden) {
      rows.push({
        kind: "showAll",
        key: `${id}:show-all`,
        groupId: id,
        count: results.length,
        firstHiddenKey: resultKey(id, firstHidden),
      })
    }
    return rows
  })
  return [...recent, ...resultRows]
}

function resultKey(groupId: string, result: SearchResult<NovaSearchItem>) {
  return `${groupId}:${result.item.key}`
}

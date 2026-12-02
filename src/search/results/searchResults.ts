import { fillQuery } from "../links"
import { matchSearch, type SearchMatch } from "./matchSearch"
import {
  SEARCH_GROUPS,
  type SearchGroup,
  type SearchItem,
  type SearchOrder,
  type SearchResult,
} from "./searchTypes"

/**
 * The items that the search finds, the best first: by the score of the
 * matcher; for the same score the items of the current app first, then
 * those of the current cell, then by the order of the groups. Otherwise
 * they keep their order.
 *
 * A `search` entry (an item with `queryHref`) shows when the first word of
 * the search finds one of its terms (the keywords of the entry, not its
 * title), and more words follow: "wiki gripper" shows "Search in the robot
 * wiki: gripper", whose link has "gripper" as `{query}`. "robot pad" does not
 * show it: "robot" is only in its title.
 */
export function findSearchResults<T extends SearchItem>(
  query: string,
  items: readonly T[],
  order: SearchOrder = {},
): SearchResult<T>[] {
  // `flatMap` gives a new list: `sort` does not change `items`
  return items
    .flatMap((item) =>
      item.queryHref === undefined
        ? resultOf(query, item)
        : searchEntryResult(query, item, item.queryHref),
    )
    .sort(compareResults(order))
}

/**
 * The results of `findSearchResults` in groups: the group with the best
 * result first, and in each group the best results first.
 */
export function groupSearchResults<T extends SearchItem>(
  query: string,
  items: readonly T[],
  order: SearchOrder = {},
): SearchGroup<T>[] {
  return groupsOf(findSearchResults(query, items, order))
}

/** What an item matches when the list shows it without a search */
const WITHOUT_QUERY: SearchMatch = { score: 0, titleRanges: [] }

/**
 * What the list shows while the field is empty, such as what needs attention
 * in Settings: the items as they are given, in groups in the order of the
 * groups.
 */
export function groupsWithoutQuery<T extends SearchItem>(
  items: readonly T[],
  order: SearchOrder = {},
): SearchGroup<T>[] {
  const rank = groupRank(order)
  return groupsOf(
    items
      .map((item) => ({ item, match: WITHOUT_QUERY, score: 0 }))
      .sort((a, b) => rank(a.item) - rank(b.item)),
  )
}

function resultOf<T extends SearchItem>(
  query: string,
  item: T,
): SearchResult<T>[] {
  const match = matchSearch(query, {
    title: item.title,
    terms: item.terms,
    path: item.context ?? item.path,
  })
  return match ? [{ item, match, score: match.score }] : []
}

function searchEntryResult<T extends SearchItem>(
  query: string,
  item: T,
  queryHref: string,
): SearchResult<T>[] {
  const search = query.trim()
  const end = search.search(/\s/)
  if (end < 0) return []
  const first = search.slice(0, end)
  const rest = search.slice(end).trim()
  // Only its terms find it: the words of a title, such as "robot", "search"
  // or "the", would show it for many searches
  const match = matchSearch(first, { title: "", terms: item.terms, path: [] })
  const href = fillQuery(queryHref, rest)
  if (!match || href === undefined) return []
  // The row still marks the word in the title when the title has it
  const inTitle = matchSearch(first, { title: item.title, terms: [], path: [] })
  return [
    {
      // The marks of the title stay right: the title starts the same
      item: { ...item, title: `${item.title}: ${rest}`, href, query: rest },
      match: { ...match, titleRanges: inTitle?.titleRanges ?? [] },
      score: match.score,
    },
  ]
}

function compareResults(order: SearchOrder) {
  const rank = groupRank(order)
  const isOfCurrentApp = ({ item }: SearchResult) =>
    order.currentApp !== undefined && item.appKey === order.currentApp ? 1 : 0
  const isInCurrentCell = ({ item }: SearchResult) =>
    order.currentCell !== undefined && item.cell === order.currentCell ? 1 : 0
  return (a: SearchResult, b: SearchResult) =>
    b.score - a.score ||
    isOfCurrentApp(b) - isOfCurrentApp(a) ||
    isInCurrentCell(b) - isInCurrentCell(a) ||
    rank(a.item) - rank(b.item)
}

/** The place of the group of an item in the order of the groups */
function groupRank({ groupOrder = SEARCH_GROUPS }: SearchOrder) {
  return (item: SearchItem) => {
    const index = groupOrder.indexOf(item.group)
    return index < 0 ? groupOrder.length : index
  }
}

/** Sorted results in groups: each group where its first result is */
function groupsOf<T extends SearchItem>(
  results: readonly SearchResult<T>[],
): SearchGroup<T>[] {
  const groups = new Map<string, SearchResult<T>[]>()
  for (const result of results) {
    const group = groups.get(result.item.group) ?? []
    group.push(result)
    groups.set(result.item.group, group)
  }
  return Array.from(groups, ([id, results]) => ({ id, results }))
}

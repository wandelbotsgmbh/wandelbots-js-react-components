import { canOpenApp, type NovaApp } from "../apps/novaApps"
import type { SearchEntryFor, SearchIndexEntry } from "../format/searchIndex"
import { appLink, appLinkExceptQuery, type LinkValues } from "../links"
import type { SearchIndexes } from "../loading/searchIndexLoader"
import { hasCapability, type NovaSession } from "../rights/appAccess"
import { textIn, wordsOfAllLanguages } from "../texts"
import {
  type NovaCell,
  type NovaController,
  type NovaThing,
  type NovaThings,
  tcpName,
  thingsOfKind,
} from "../things/novaThings"
import type { SearchTerm } from "./matchSearch"
import type { EntrySearchItem, SearchGroupId } from "./searchTypes"

/**
 * What a robot controller is also called, in every language, by whether it
 * is virtual: the keywords of the robots of NovaDeck's search
 * (`Settings.Search.Robots.*.Keywords.lb`)
 */
const VIRTUAL_WORDS = ["virtual robot", "simulation", "virtueller Roboter"]
const PHYSICAL_WORDS = [
  "physical robot",
  "real robot",
  "hardware",
  "physischer Roboter",
  "echter Roboter",
]

/** The label of the IP address, which the row shows when the search found it */
const IP_LABEL = "IP"

/** What `searchItems` makes the items of */
export interface SearchItemsOptions {
  /** The apps that the user may open (`novaApps`). An app that the user may not open gives no items. */
  readonly apps: readonly NovaApp[]
  /** The entries of the search index of each app (`SearchIndexLoader.load`) */
  readonly indexes: SearchIndexes
  /** The cells with their robot controllers, motion groups and TCPs */
  readonly things?: NovaThings
  /**
   * The session of the user; `undefined` while it loads: then the user may
   * open no app with a search index, and no entry shows
   */
  readonly session: NovaSession | undefined
  /** The language of the texts, such as "en" or "de" */
  readonly language: string
  /**
   * The key of an app whose search index is not used: Settings shows its own
   * kinds of results inside Settings.
   */
  readonly skipIndexOf?: string
}

/**
 * The items of the search indexes: each entry for each app, once, or for each
 * thing that its `for` names. A cell app has the things of its own cell, a
 * system app those of every cell. The entries of an app that the user may not
 * open never show (`canOpenApp`), also when the list has the app. An entry
 * with a capability shows only for a user with it, for the cell of the item.
 * An entry whose link cannot be filled is left out.
 *
 * A `details` entry is the page of the thing itself: its item has the name of
 * the thing as its title, in the group of the thing. A `page` or an `action`
 * with `for` keeps its own title and has the thing in its path.
 */
export function searchItems({
  apps,
  indexes,
  things,
  session,
  language,
  skipIndexOf,
}: SearchItemsOptions): EntrySearchItem[] {
  const cells = things?.cells ?? []
  const cellNames = new Set([
    ...cells.map(({ name }) => name),
    ...apps.flatMap(({ cell }) => (cell === undefined ? [] : [cell])),
  ])
  // With only one cell, the rows show no cell name, as on the homescreen
  const showsCell = cellNames.size > 1

  return apps.flatMap((app) => {
    if (app.key === skipIndexOf || !canOpenApp(session, app)) return []
    const entries = indexes.get(app.key) ?? []
    const appCells =
      app.cell === undefined
        ? cells
        : [cells.find(({ name }) => name === app.cell) ?? { name: app.cell }]
    const context = {
      app,
      appName: textIn(app.name, language),
      appCells,
      session,
      language,
      showsCell,
    }
    return entries.flatMap((entry) => itemsOfEntry(entry, context))
  })
}

interface EntryContext {
  app: NovaApp
  appName: string
  /** The cells whose things the app has */
  appCells: readonly NovaCell[]
  session: NovaSession | undefined
  language: string
  showsCell: boolean
}

function itemsOfEntry(
  entry: SearchIndexEntry,
  context: EntryContext,
): EntrySearchItem[] {
  const { app, appName, session, language, showsCell } = context
  const base = {
    app,
    appKey: app.key,
    appName,
    entry,
    kind: entry.kind,
    group: groupOf(entry),
    title: textIn(entry.title, language),
    icon: entry.icon,
    openInNewTab: app.openInNewTab,
  }
  const keywords = wordsOfAllLanguages(entry.keywords)
  const may = (cell: string | undefined) =>
    entry.capability === undefined ||
    hasCapability(session, entry.capability, cell)

  if (entry.for === undefined) {
    const { cell } = app
    if (!may(cell)) return []
    const values = { cell }
    const item = {
      ...base,
      key: `${app.key}/${entry.id}`,
      path: cell !== undefined && showsCell ? [cell] : [],
      terms: keywords,
      context: [...(cell === undefined ? [] : [cell]), appName],
      cell,
    }
    if (entry.kind === "search") {
      const queryHref = appLinkExceptQuery(app, entry.link, values)
      if (queryHref === undefined) return []
      return [{ ...item, href: queryHref.split("{query}").join(""), queryHref }]
    }
    const href = appLink(app, entry.link, values)
    return href === undefined ? [] : [{ ...item, href }]
  }

  const kind = entry.for
  return thingsOfKind(kind, context.appCells).flatMap(
    (thing): EntrySearchItem[] => {
      const cell = thing.cell.name
      if (!may(cell)) return []
      const href = appLink(app, entry.link, valuesOf(thing))
      if (href === undefined) return []

      const names = namesOf(thing)
      const atCell = showsCell ? [cell] : []
      // The words of the things above it narrow a search to it
      const above = [...namesAbove(thing), ...detailsAbove(thing), appName]
      const item = {
        ...base,
        for: kind,
        key: `${app.key}/${entry.id}:${keyOf(thing)}`,
        href,
        cell,
      }
      if (entry.kind === "details") {
        // The page of the thing itself: the row shows the thing as its title,
        // and the search finds it by its words
        return [
          {
            ...item,
            title: names[names.length - 1] ?? cell,
            path: [...(kind === "cell" ? [] : atCell), ...names.slice(0, -1)],
            terms: [base.title, ...keywords, ...termsOf(thing)],
            context: above,
            details: detailsOf(thing),
          },
        ]
      }
      // A page or an action for the thing, such as the backup of a cell: the
      // row shows the title of the entry, and the thing in its path. The words
      // of the thing only narrow a search: the name of a robot controller
      // finds its details page, not each of its pages and actions.
      return [
        {
          ...item,
          path: [...atCell, ...names],
          terms: keywords,
          context: [...above, ownName(thing), ...wordsOf(thing)],
        },
      ]
    },
  )
}

/** The group of the details page of each kind of thing */
const THING_GROUPS: Record<SearchEntryFor, SearchGroupId> = {
  cell: "cells",
  controller: "controllers",
  "motion-group": "motion-groups",
  tcp: "tcps",
}

/** The group of an entry: of its kind, and for a details page of its thing */
function groupOf(entry: SearchIndexEntry): SearchGroupId {
  switch (entry.kind) {
    case "page":
      return "pages"
    case "details":
      return THING_GROUPS[entry.for]
    case "action":
      return "actions"
    case "search":
      return "searches"
  }
}

function valuesOf(thing: NovaThing): LinkValues {
  return {
    cell: thing.cell.name,
    controller: thing.controller?.name,
    motionGroup: thing.motionGroup?.id,
    tcp: thing.tcp?.id,
  }
}

function keyOf(thing: NovaThing): string {
  return [
    thing.cell.name,
    thing.controller?.name,
    thing.motionGroup?.id,
    thing.tcp?.id,
  ]
    .filter((name) => name !== undefined)
    .join("/")
}

/**
 * What the row shows of a thing and the things above it, below its cell. A
 * motion group names its robot controller ("0@ur10e"), so the robot
 * controller is not shown with it.
 */
function namesOf(thing: NovaThing): string[] {
  switch (thing.kind) {
    case "cell":
      return []
    case "controller":
      return thing.controller ? [thing.controller.name] : []
    case "motion-group":
      return thing.motionGroup ? [thing.motionGroup.id] : []
    case "tcp":
      return thing.motionGroup && thing.tcp
        ? [thing.motionGroup.id, tcpName(thing.tcp)]
        : []
  }
}

/** The name of the thing itself */
function ownName(thing: NovaThing): string {
  switch (thing.kind) {
    case "cell":
      return thing.cell.name
    case "controller":
      return thing.controller?.name ?? thing.cell.name
    case "motion-group":
      return thing.motionGroup?.id ?? thing.cell.name
    case "tcp":
      return thing.tcp ? tcpName(thing.tcp) : thing.cell.name
  }
}

/** The names of the things above a thing, its cell first */
function namesAbove(thing: NovaThing): string[] {
  const chain = [
    thing.cell.name,
    thing.controller?.name,
    thing.motionGroup?.id,
    thing.tcp?.id,
  ]
  const depth = { cell: 0, controller: 1, "motion-group": 2, tcp: 3 }[
    thing.kind
  ]
  return chain
    .slice(0, depth)
    .filter((name): name is string => name !== undefined)
}

/** What the details page of a thing is found by: its name is its title */
function termsOf(thing: NovaThing): SearchTerm[] {
  switch (thing.kind) {
    case "cell":
      return thing.cell.description ? [thing.cell.description] : []
    case "controller":
      return thing.controller ? controllerTerms(thing.controller) : []
    case "motion-group":
      return thing.motionGroup?.model ? [thing.motionGroup.model] : []
    case "tcp":
      return thing.tcp?.name !== undefined && thing.tcp.name !== thing.tcp.id
        ? [thing.tcp.id]
        : []
  }
}

/** What narrows a search to the results of a thing: the words of its details page */
function wordsOf(thing: NovaThing): string[] {
  return termsOf(thing).map((term) =>
    typeof term === "string" ? term : term.value,
  )
}

/** What narrows a search to the things below a robot controller and a motion group */
function detailsAbove(thing: NovaThing): string[] {
  const words: string[] = []
  if (thing.kind !== "controller" && thing.controller) {
    words.push(
      ...controllerTerms(thing.controller).map((term) =>
        typeof term === "string" ? term : term.value,
      ),
    )
  }
  if (thing.kind === "tcp" && thing.motionGroup?.model) {
    words.push(thing.motionGroup.model)
  }
  return words
}

function controllerTerms(controller: NovaController): SearchTerm[] {
  const { manufacturer, model, ip, isVirtual } = controller
  return [
    ...[manufacturer, model].filter((term) => term !== undefined),
    // The row shows the address only when the search found it
    ...(ip ? [{ label: IP_LABEL, value: ip }] : []),
    ...(isVirtual === undefined
      ? []
      : isVirtual
        ? VIRTUAL_WORDS
        : PHYSICAL_WORDS),
  ]
}

/** What the row shows after the path of the details page of a thing */
function detailsOf(thing: NovaThing): string[] | undefined {
  switch (thing.kind) {
    case "cell":
      return thing.cell.description ? [thing.cell.description] : undefined
    case "controller": {
      const details = [
        thing.controller?.manufacturer,
        thing.controller?.model,
      ].filter((detail) => detail !== undefined)
      return details.length > 0 ? details : undefined
    }
    case "motion-group":
      return thing.motionGroup?.model ? [thing.motionGroup.model] : undefined
    case "tcp":
      return undefined
  }
}

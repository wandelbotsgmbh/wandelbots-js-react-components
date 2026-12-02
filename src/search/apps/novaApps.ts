import { SEARCH_INDEX_FILE, type LanguageText } from "../format/searchIndex"
import { hasOwn } from "../hasOwn"
import { canAccessApp, type NovaSession } from "../rights/appAccess"

/** A system app is not in a cell (Settings, App Store); a cell app is in each cell (Robot Pad) */
export type AppScope = "system" | "cell"

/** One of NOVA's own apps, which the API does not list: the charts of NOVA install them */
export interface NovaAppDefinition {
  /** The id of its tile on the homescreen and in the rights, such as "settings"; for a cell app its service name, such as "robot-pad" */
  readonly id: string
  /** A system app, or an app in each cell */
  readonly scope: AppScope
  /** Its name on the homescreen, per language */
  readonly name: LanguageText
  /** Where it is, such as "/settings"; for a cell app the part after the cell, such as "/robot-pad" */
  readonly path: string
  /** The address of its icon. NovaDeck serves the icons of NOVA's own apps. */
  readonly icon: string
  /** Whether it serves `search-index.json` in its root */
  readonly hasSearchIndex: boolean
  /** Opens in a new tab, as Documentation on the homescreen */
  readonly openInNewTab?: boolean
}

/** The App Store. The texts are those of NovaDeck's homescreen (`Homescreen.App.*.lb`). */
export const APP_STORE_APP: NovaAppDefinition = {
  id: "appManager",
  scope: "system",
  name: { en: "App Store", de: "App Store" },
  path: "/store",
  icon: "/img/app_icons/app_manager.svg",
  hasSearchIndex: true,
}

/** Documentation: it opens in a new tab */
export const DOCUMENTATION_APP: NovaAppDefinition = {
  id: "docs",
  scope: "system",
  name: { en: "Documentation", de: "Dokumentation" },
  path: "/docs",
  icon: "/img/app_icons/documentation.svg",
  hasSearchIndex: false,
  openInNewTab: true,
}

/** The page of the NOVA API */
export const NOVA_API_APP: NovaAppDefinition = {
  id: "api",
  scope: "system",
  name: { en: "NOVA API", de: "NOVA API" },
  path: "/api/v2/ui",
  icon: "/img/app_icons/nova_api.svg",
  hasSearchIndex: false,
}

/** Settings, "Setup" on the homescreen */
export const SETTINGS_APP: NovaAppDefinition = {
  id: "settings",
  scope: "system",
  name: { en: "Setup", de: "Einrichtung" },
  path: "/settings",
  icon: "/img/app_icons/configuration.svg",
  hasSearchIndex: true,
}

/**
 * Not in the list by default: NovaDeck shows it behind its feature flag
 * `workspaces`, and adds it with `adjust`.
 */
export const WORKSPACES_APP: NovaAppDefinition = {
  id: "workspaces",
  scope: "system",
  name: { en: "Spaces", de: "Bereiche" },
  path: "/workspaces",
  icon: "/img/app_icons/workspaces.svg",
  hasSearchIndex: false,
}

/** Robot Pad, in each cell */
export const ROBOT_PAD_APP: NovaAppDefinition = {
  id: "robot-pad",
  scope: "cell",
  name: { en: "Robot Pad", de: "Robot Pad" },
  path: "/robot-pad",
  icon: "/img/app_icons/robot_pad.svg",
  hasSearchIndex: true,
}

/** Signals, in each cell */
export const SIGNALS_APP: NovaAppDefinition = {
  id: "signals",
  scope: "cell",
  name: { en: "Signals", de: "Signale" },
  path: "/signals",
  icon: "/img/app_icons/signals.png",
  hasSearchIndex: true,
}

/** NOVA's own system apps, in the order of the homescreen */
export const NOVA_SYSTEM_APPS: readonly NovaAppDefinition[] = [
  APP_STORE_APP,
  DOCUMENTATION_APP,
  NOVA_API_APP,
  SETTINGS_APP,
]

/** NOVA's own apps of each cell, in the order of the homescreen */
export const NOVA_CELL_APPS: readonly NovaAppDefinition[] = [
  ROBOT_PAD_APP,
  SIGNALS_APP,
]

/** An app of the list: a system app, or an app of a cell */
export interface NovaApp {
  /** Unique in the list: the id of a system app, "<cell>/<id>" for an app of a cell */
  readonly key: string
  /** The id of one of NOVA's own apps ("settings", "robot-pad"), or the name of an installed app */
  readonly id: string
  /** A system app, or an app of a cell */
  readonly scope: AppScope
  /** The cell of a cell app */
  readonly cell?: string
  /** Its name per language; an installed app has its name in English only */
  readonly name: LanguageText
  /** Installed in its cell by a user (App Store), not one of NOVA's own apps */
  readonly isInstalled: boolean
  /** Where it opens, such as "/settings" or "/cell/robot-pad" */
  readonly href: string
  /** Its root, with a slash at the end: the links of its search index are relative to it */
  readonly baseUrl: string
  /** Where its search index is; none for an app without one */
  readonly searchIndexUrl?: string
  /** The address of its icon */
  readonly icon?: string
  /** Opens in a new tab, as Documentation */
  readonly openInNewTab?: boolean
}

/** An app that a user installed in a cell: the fields of the app definition of the NOVA API (`App`) that the list reads */
export interface InstalledApp {
  /** The name of the app, which is also its address in the cell */
  readonly name: string
  /** The path of its icon in the app */
  readonly app_icon?: string
}

/** What `novaApps` makes the list of the apps from */
export interface NovaAppsOptions {
  /** The cells, in the order that the list shows them */
  readonly cells: readonly { readonly name: string }[]
  /** The installed apps of each cell, by the name of the cell (`installedAppsFromNats`) */
  readonly installedApps?: Readonly<Record<string, readonly InstalledApp[]>>
  /** The session of the user; `undefined` while it loads */
  readonly session: NovaSession | undefined
  /** Where NOVA is, such as "https://nova.example"; without it, the host of the page */
  readonly origin?: string
  /**
   * Changes the list before the rights are checked: NovaDeck adds Workspaces
   * behind its feature flag (`appOfDefinition(WORKSPACES_APP)`), or changes
   * where an app opens for some users.
   */
  readonly adjust?: (apps: NovaApp[]) => NovaApp[]
}

/**
 * The apps that the user may open: NOVA's own system apps, and in each cell
 * NOVA's own cell apps and then the installed apps by name. An installed app
 * with the name of one of NOVA's own cell apps is left out.
 */
export function novaApps({
  cells,
  installedApps = {},
  session,
  origin = "",
  adjust,
}: NovaAppsOptions): NovaApp[] {
  const ownCellApps = new Set(NOVA_CELL_APPS.map(({ id }) => id))
  const apps = [
    ...NOVA_SYSTEM_APPS.map((definition) =>
      appOfDefinition(definition, { origin }),
    ),
    ...cells.flatMap(({ name: cell }) => [
      ...NOVA_CELL_APPS.map((definition) =>
        appOfDefinition(definition, { cell, origin }),
      ),
      ...(hasOwn(installedApps, cell) ? (installedApps[cell] ?? []) : [])
        .filter(({ name }) => !ownCellApps.has(name))
        // `filter` gives a new list: `sort` does not change the given one
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((app) => installedApp(cell, app, origin)),
    ]),
  ]
  return (adjust ? adjust(apps) : apps).filter((app) =>
    canOpenApp(session, app),
  )
}

/**
 * Whether the user may open an app: the rules of `canAccessApp`. NOVA's own
 * cell apps need access to their cell; an installed app needs
 * `can_manage_apps` in its cell.
 */
export function canOpenApp(
  session: NovaSession | undefined,
  app: NovaApp,
): boolean {
  return canAccessApp(session, {
    // NovaDeck gives an installed app an id of its own, so that the rules of
    // the system apps never apply to it
    id: app.isInstalled ? app.key : app.id,
    name: app.id,
    cellName: app.cell,
  })
}

/** The app of a definition, in a cell for a cell app */
export function appOfDefinition(
  definition: NovaAppDefinition,
  { cell, origin = "" }: { cell?: string; origin?: string },
): NovaApp {
  if (definition.scope === "cell" && cell === undefined) {
    throw new Error(`The cell app ${definition.id} needs a cell`)
  }
  const inCell = definition.scope === "cell" ? cell : undefined
  const href =
    inCell === undefined
      ? `${origin}${definition.path}`
      : `${origin}/${encodeURIComponent(inCell)}${definition.path}`
  return {
    key: inCell === undefined ? definition.id : `${inCell}/${definition.id}`,
    id: definition.id,
    scope: definition.scope,
    cell: inCell,
    name: definition.name,
    isInstalled: false,
    href,
    baseUrl: `${href}/`,
    searchIndexUrl: definition.hasSearchIndex
      ? `${href}/${SEARCH_INDEX_FILE}`
      : undefined,
    icon: `${origin}${definition.icon}`,
    openInNewTab: definition.openInNewTab,
  }
}

/** An app that a user installed in a cell. Its search index is always `/<cell>/<app>/search-index.json`. */
export function installedApp(
  cell: string,
  app: InstalledApp,
  origin = "",
): NovaApp {
  const href = `${origin}/${encodeURIComponent(cell)}/${encodeURIComponent(app.name)}`
  return {
    key: `${cell}/${app.name}`,
    id: app.name,
    scope: "cell",
    cell,
    name: { en: app.name },
    isInstalled: true,
    href,
    baseUrl: `${href}/`,
    searchIndexUrl: `${href}/${SEARCH_INDEX_FILE}`,
    icon: app.app_icon ? `${href}/${app.app_icon}` : undefined,
  }
}

const NATS_APP_SUBJECT = /^nova\.v2\.cells\.([^.]+)\.apps\.([^.]+)$/

/**
 * The installed apps of each cell, from what NovaDeck reads on NATS: the app
 * definition of each subject `nova.v2.cells.<cell>.apps.<app>`. A deleted app
 * (a definition without a name) is left out.
 */
export function installedAppsFromNats(
  bySubject: Readonly<Record<string, Partial<InstalledApp> | null | undefined>>,
): Record<string, InstalledApp[]> {
  const byCell = new Map<string, InstalledApp[]>()
  for (const [subject, app] of Object.entries(bySubject)) {
    const cell = NATS_APP_SUBJECT.exec(subject)?.[1]
    if (cell === undefined || typeof app?.name !== "string" || !app.name) {
      continue
    }
    const apps = byCell.get(cell) ?? []
    apps.push(
      typeof app.app_icon === "string"
        ? { name: app.name, app_icon: app.app_icon }
        : { name: app.name },
    )
    byCell.set(cell, apps)
  }
  return Object.fromEntries(byCell)
}

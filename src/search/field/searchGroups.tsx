import { ArrowForwardFilled } from "@wandelbots/icons/ArrowForwardFilled"
import { Robot } from "@wandelbots/icons/Robot"
import { RobotArm } from "@wandelbots/icons/RobotArm"
import { SearchFilled } from "@wandelbots/icons/SearchFilled"
import { SpaceDashboardOutlined } from "@wandelbots/icons/SpaceDashboardOutlined"
import { Stack } from "@wandelbots/icons/Stack"
import { Tcp } from "@wandelbots/icons/Tcp"
import type { ReactNode } from "react"
import { i18n } from "../../i18n/config"
import { hasOwn } from "../hasOwn"
import { entryIcon, ROW_ICON_SIZE } from "../icons"
import { SEARCH_GROUPS, type SearchGroupId } from "../results/searchTypes"
import { textIn } from "../texts"
import type {
  NovaSearchItem,
  SearchGroupDefinition,
  SearchIconTone,
} from "./searchItemTypes"

/** The icon of each core kind: one icon per kind */
const KINDS: Record<
  SearchGroupId,
  { icon: ReactNode; iconTone?: SearchIconTone }
> = {
  pages: { icon: <SpaceDashboardOutlined size={ROW_ICON_SIZE} aria-hidden /> },
  actions: {
    icon: <ArrowForwardFilled size={ROW_ICON_SIZE} aria-hidden />,
    iconTone: "primary",
  },
  cells: { icon: <Stack size={ROW_ICON_SIZE} aria-hidden /> },
  controllers: { icon: <Robot size={ROW_ICON_SIZE} aria-hidden /> },
  "motion-groups": { icon: <RobotArm size={ROW_ICON_SIZE} aria-hidden /> },
  tcps: { icon: <Tcp size={ROW_ICON_SIZE} aria-hidden /> },
  searches: {
    icon: <SearchFilled size={ROW_ICON_SIZE} aria-hidden />,
    iconTone: "primary",
  },
}

/**
 * The groups of the core kinds, in the order of `SEARCH_GROUPS`: pages (also
 * a `page` entry with `for`), actions, cells, robot controllers, motion
 * groups and TCPs (the `details` entries), searches in apps. An app with
 * kinds of its own gives its list with these and its own groups, in the
 * order that it wants.
 */
export const DEFAULT_SEARCH_GROUPS: readonly SearchGroupDefinition[] =
  SEARCH_GROUPS.map((id) => ({ id, ...KINDS[id] }))

/**
 * The definition of a group: the one of the list, and for a core kind what
 * it leaves out from the definition of the library
 */
export function groupDefinition(
  groups: readonly SearchGroupDefinition[],
  id: string,
): SearchGroupDefinition | undefined {
  const own = groups.find((group) => group.id === id)
  const core = DEFAULT_SEARCH_GROUPS.find((group) => group.id === id)
  if (!own || !core) return own ?? core
  return {
    id,
    label: own.label ?? core.label,
    icon: own.icon ?? core.icon,
    iconTone: own.iconTone ?? core.iconTone,
  }
}

/** The key of the name of each core kind and of the recent searches in the translations */
const GROUP_LABELS: Readonly<Record<string, string>> = {
  pages: "Search.Group.Pages.lb",
  actions: "Search.Group.Actions.lb",
  cells: "Search.Group.Cells.lb",
  controllers: "Search.Group.Controllers.lb",
  "motion-groups": "Search.Group.MotionGroups.lb",
  tcps: "Search.Group.Tcps.lb",
  searches: "Search.Group.Searches.lb",
  recent: "Search.Group.Recent.lb",
}

/** The name of a group in a language: the texts of a core kind are those of the library's `i18n` */
export function groupLabel(
  group: SearchGroupDefinition | undefined,
  id: string,
  language: string,
): string {
  const label = group?.label
  if (typeof label === "string") return label
  if (label) return textIn(label, language)
  return hasOwn(GROUP_LABELS, id)
    ? i18n.t(GROUP_LABELS[id], { lng: language })
    : id
}

/**
 * The icon of a row: the React icon of an item of the app, else the icon
 * that the entry names, else the icon of the group, else the one of a page.
 */
export function rowIcon(
  item: NovaSearchItem,
  group: SearchGroupDefinition | undefined,
): ReactNode {
  return (
    item.ui?.icon ?? entryIcon(item.icon) ?? group?.icon ?? KINDS.pages.icon
  )
}

/** The tile behind the icon of a row */
export function rowIconTone(
  item: NovaSearchItem,
  group: SearchGroupDefinition | undefined,
): SearchIconTone {
  return item.ui?.iconTone ?? group?.iconTone ?? "neutral"
}

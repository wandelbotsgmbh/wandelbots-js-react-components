import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@wandelbots/hui"
import { HomeFilled } from "@wandelbots/icons/HomeFilled"
import { SpaceDashboardOutlined } from "@wandelbots/icons/SpaceDashboardOutlined"
import { type MouseEvent, type ReactNode, useState } from "react"
import { Text } from "../../missing-in-hui/Text"
import type { NovaApp } from "../apps/novaApps"
import { type NavigateFunction, pathInApp } from "../openLink"
import { textIn } from "../texts"
import { useLibraryTranslation } from "../useLibraryTranslation"
import { appMenuSections } from "./appMenuSections"

/** The props of `NovaHeader` */
export interface NovaHeaderProps {
  /**
   * The apps that the user may open (`useNovaApps`): the app menu shows
   * them, the system apps first and then the apps of each cell.
   */
  readonly apps: readonly NovaApp[]
  /** The key of the app that shows the header (`NovaApp.key`): its icon and name on the left, and marked in the menu */
  readonly currentApp?: string
  /**
   * The name on the left, for a page that is no app of the list, such as the
   * homescreen, or for an app that the user may not have in the list, such as
   * an operator in an installed app. Without it, and without the current app
   * in the list, the name of the menu ("Apps").
   */
  readonly appName?: string
  /** The icon on the left, for a page or an app that is not in the list */
  readonly appIcon?: ReactNode
  /** The address of the homescreen, the first item of the menu. Default: "/". `null`: no item. */
  readonly homeHref?: string | null
  /** Opens the start page of the current app with the navigation of the app (see `NovaSearchField`) */
  readonly onNavigate?: NavigateFunction
  /** The search field in the middle, such as a `NovaSearchField`. Without it, the middle is empty. */
  readonly search?: ReactNode
  /** The parts of the app on the right, such as the safety bar and the motion group select of Robot Pad */
  readonly end?: ReactNode
  /** Default: "static" */
  readonly position?: NovaHeaderPosition
  /** Classes of the bar, added to its own */
  readonly className?: string
}

/**
 * Where the header is: in the flow of the page (`static`, `relative`), or on
 * the top of the page or of its scrolling parent (`fixed`, `absolute`,
 * `sticky`), as the positions of MUI's AppBar
 */
export type NovaHeaderPosition =
  | "static"
  | "relative"
  | "fixed"
  | "absolute"
  | "sticky"

/** The classes of each position, as MUI's AppBar has them */
const POSITIONS: Record<NovaHeaderPosition, string> = {
  static: "static",
  relative: "relative",
  fixed: "fixed top-0 right-0 left-auto z-[1100]",
  absolute: "absolute top-0 right-0 left-auto z-[1100]",
  sticky: "sticky top-0 z-[1100]",
}

/** The height of the header, as the bars of NovaDeck and Robot Pad */
const HEADER_HEIGHT = 62
const NAME_ICON_SIZE = 28
const MENU_ICON_SIZE = 20

/**
 * The header of a NOVA app: on the left the icon and the name of the current
 * app, which open the app menu; in the middle the search field; on the right
 * the parts of the app. The app menu shows the homescreen, the system apps,
 * and the apps of each cell, with the name of the cell as a heading when
 * there is more than one cell. The current app is marked. The texts and the
 * names of the apps are in the language of the library's `i18n`.
 */
export function NovaHeader({
  apps,
  currentApp,
  appName,
  appIcon,
  homeHref = "/",
  onNavigate,
  search,
  end,
  position = "static",
  className,
}: NovaHeaderProps) {
  // The library's own i18n. Not with externalizeComponent: its provider
  // would also give the library's i18n to the parts of the app in the
  // header (appIcon, search, end), which would then show its keys.
  const { t, i18n } = useLibraryTranslation()
  const language = i18n.language
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const current = apps.find(({ key }) => key === currentApp)
  // Without an app of the list (the session still loads, or the user may not
  // open the current app), the button has the name of the menu
  const name =
    appName ??
    (current ? textIn(current.name, language) : t("NovaHeader.AppMenu.lb"))
  const icon =
    appIcon ??
    (current ? <AppIcon app={current} size={NAME_ICON_SIZE} /> : null)
  const closeMenu = () => setIsMenuOpen(false)

  return (
    <header
      className={cn(
        "box-border flex w-full shrink-0 flex-col border-0 border-b border-solid border-border bg-background text-foreground",
        POSITIONS[position],
        className,
      )}
    >
      <div
        className="box-border grid items-center gap-x-4 px-4 sm:px-6"
        style={{
          minHeight: HEADER_HEIGHT,
          // The search stays in the middle while the parts on the left and
          // on the right fit
          gridTemplateColumns: search
            ? "minmax(max-content, 1fr) minmax(200px, 560px) minmax(max-content, 1fr)"
            : "minmax(max-content, 1fr) minmax(max-content, 1fr)",
        }}
      >
        <div className="flex min-w-0 items-center">
          <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <DropdownMenuTrigger className="-ml-2 box-border flex cursor-pointer appearance-none items-center gap-2 rounded-lg border-0 bg-transparent px-2 py-1 text-foreground [font-family:inherit] outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              {icon}
              <Text as="span" noWrap className="text-base font-semibold">
                {name}
              </Text>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              aria-label={t("NovaHeader.AppMenu.lb")}
              className="min-w-[240px]"
            >
              {menuItems({
                apps,
                language,
                currentApp,
                homeHref,
                homescreen: t("NovaHeader.Homescreen.lb"),
                onNavigate,
                closeMenu,
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {search && <div className="min-w-0">{search}</div>}
        <div className="flex min-w-0 items-center justify-end gap-4">{end}</div>
      </div>
    </header>
  )
}

/**
 * The items of the menu: the homescreen, the system apps, and the apps of
 * each cell, in a group with the name of the cell when there is more than
 * one cell
 */
function menuItems({
  apps,
  language,
  currentApp,
  homeHref,
  homescreen,
  onNavigate,
  closeMenu,
}: {
  apps: readonly NovaApp[]
  language: string
  currentApp: string | undefined
  homeHref: string | null
  homescreen: string
  onNavigate: NavigateFunction | undefined
  closeMenu: () => void
}): ReactNode[] {
  const items: ReactNode[] = []
  if (homeHref !== null) {
    items.push(
      <DropdownMenuItem
        key="homescreen"
        // biome-ignore lint/a11y/useAnchorContent: the item puts its children into the link
        render={<a href={homeHref} />}
        onClick={closeMenu}
        className={MENU_ITEM_CLASS_NAME}
      >
        <HomeFilled size={MENU_ICON_SIZE} aria-hidden className="size-5" />
        {homescreen}
      </DropdownMenuItem>,
    )
  }
  const sections = appMenuSections(apps)
  const showsCells =
    sections.filter(({ cell }) => cell !== undefined).length > 1
  for (const section of sections) {
    const sectionKey = section.cell ?? "system"
    if (items.length > 0) {
      items.push(<DropdownMenuSeparator key={`${sectionKey}-divider`} />)
    }
    const appItems = section.apps.map((app) => {
      const isCurrent = app.key === currentApp
      return (
        <DropdownMenuItem
          key={app.key}
          render={
            // biome-ignore lint/a11y/useAnchorContent: the item puts its children into the link
            <a
              href={app.href}
              target={app.openInNewTab ? "_blank" : undefined}
              rel={app.openInNewTab ? "noopener noreferrer" : undefined}
              aria-current={isCurrent ? "page" : undefined}
            />
          }
          className={cn(
            MENU_ITEM_CLASS_NAME,
            isCurrent && "bg-menu-item-selected",
          )}
          onClick={(event: MouseEvent) => {
            closeMenu()
            // The start page of the current app, with the navigation of the
            // app; a click with a modifier key keeps what the browser does
            const path =
              isCurrent && onNavigate && !hasModifier(event)
                ? pathInApp(app.href, app)
                : undefined
            if (onNavigate && path !== undefined) {
              event.preventDefault()
              onNavigate(app.href, path)
            }
          }}
        >
          <AppIcon app={app} size={MENU_ICON_SIZE} />
          {textIn(app.name, language)}
        </DropdownMenuItem>
      )
    })
    if (showsCells && section.cell !== undefined) {
      items.push(
        <DropdownMenuGroup key={`${sectionKey}-group`}>
          <DropdownMenuLabel>{section.cell}</DropdownMenuLabel>
          {appItems}
        </DropdownMenuGroup>,
      )
    } else {
      items.push(...appItems)
    }
  }
  return items
}

/** A link: no underline and the color of the menu (no preflight resets the `<a>`) */
const MENU_ITEM_CLASS_NAME = "text-popover-foreground no-underline"

function hasModifier(event: MouseEvent): boolean {
  return event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0
}

/** The icon of an app; a neutral icon when it has none, or when it does not load */
function AppIcon({ app, size }: { app: NovaApp; size: number }) {
  const [failedIcon, setFailedIcon] = useState<string>()
  if (!app.icon || failedIcon === app.icon) {
    return (
      <SpaceDashboardOutlined
        size={size}
        aria-hidden
        className="shrink-0"
        style={{ width: size, height: size }}
      />
    )
  }
  const icon = app.icon
  return (
    <img
      src={icon}
      alt=""
      onError={() => setFailedIcon(icon)}
      className="block shrink-0 rounded-lg object-contain"
      style={{ width: size, height: size }}
    />
  )
}

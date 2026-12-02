import AppBar, { type AppBarProps } from "@mui/material/AppBar"
import Box from "@mui/material/Box"
import ButtonBase from "@mui/material/ButtonBase"
import Divider from "@mui/material/Divider"
import ListItemIcon from "@mui/material/ListItemIcon"
import ListItemText from "@mui/material/ListItemText"
import ListSubheader from "@mui/material/ListSubheader"
import Menu from "@mui/material/Menu"
import MenuItem from "@mui/material/MenuItem"
import type { SxProps, Theme } from "@mui/material/styles"
import Toolbar from "@mui/material/Toolbar"
import Typography from "@mui/material/Typography"
import { ExpandLessFilled } from "@wandelbots/icons/ExpandLessFilled"
import { ExpandMoreFilled } from "@wandelbots/icons/ExpandMoreFilled"
import { HomeFilled } from "@wandelbots/icons/HomeFilled"
import { SpaceDashboardOutlined } from "@wandelbots/icons/SpaceDashboardOutlined"
import { type MouseEvent, type ReactNode, useId, useState } from "react"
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
  readonly position?: AppBarProps["position"]
  /** The styles of the bar, added to its own */
  readonly sx?: SxProps<Theme>
}

/** The height of the header, as the bars of NovaDeck and Robot Pad */
const HEADER_HEIGHT = 62
const NAME_ICON_SIZE = 28
const MENU_ICON_SIZE = 24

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
  sx,
}: NovaHeaderProps) {
  // The library's own i18n. Not with externalizeComponent: its provider
  // would also give the library's i18n to the parts of the app in the
  // header (appIcon, search, end), which would then show its keys.
  const { t, i18n } = useLibraryTranslation()
  const language = i18n.language
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const isMenuOpen = menuAnchor !== null
  const buttonId = useId()
  const menuId = useId()

  const current = apps.find(({ key }) => key === currentApp)
  // Without an app of the list (the session still loads, or the user may not
  // open the current app), the button has the name of the menu
  const name =
    appName ??
    (current ? textIn(current.name, language) : t("NovaHeader.AppMenu.lb"))
  const icon =
    appIcon ??
    (current ? <AppIcon app={current} size={NAME_ICON_SIZE} /> : null)
  const closeMenu = () => setMenuAnchor(null)

  return (
    <>
      <AppBar
        position={position}
        color="inherit"
        elevation={0}
        sx={[
          {
            bgcolor: "background.paper",
            backgroundImage: "none",
            borderBottom: 1,
            borderColor: "divider",
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Toolbar
          sx={{
            minHeight: `${HEADER_HEIGHT}px !important`,
            display: "grid",
            // The search stays in the middle while the parts on the left and
            // on the right fit
            gridTemplateColumns: search
              ? "minmax(max-content, 1fr) minmax(200px, 560px) minmax(max-content, 1fr)"
              : "minmax(max-content, 1fr) minmax(max-content, 1fr)",
            alignItems: "center",
            columnGap: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            <ButtonBase
              id={buttonId}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-controls={isMenuOpen ? menuId : undefined}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              sx={{
                gap: 1,
                ml: -1,
                px: 1,
                py: 0.5,
                borderRadius: 1,
                "&:hover, &.Mui-focusVisible": { bgcolor: "action.hover" },
              }}
            >
              {icon}
              <Typography
                component="span"
                noWrap
                sx={{ fontWeight: 600, fontSize: 16 }}
              >
                {name}
              </Typography>
              {isMenuOpen ? (
                <ExpandLessFilled size={20} aria-hidden />
              ) : (
                <ExpandMoreFilled size={20} aria-hidden />
              )}
            </ButtonBase>
          </Box>
          {search && <Box sx={{ minWidth: 0 }}>{search}</Box>}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 2,
              minWidth: 0,
            }}
          >
            {end}
          </Box>
        </Toolbar>
      </AppBar>
      <Menu
        id={menuId}
        anchorEl={menuAnchor}
        open={isMenuOpen}
        onClose={closeMenu}
        slotProps={{
          list: { "aria-label": t("NovaHeader.AppMenu.lb"), dense: true },
          paper: { sx: { minWidth: 240 } },
        }}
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
      </Menu>
    </>
  )
}

/**
 * The items of the menu, as a flat list: the menu of MUI moves the focus
 * only between its own children, and takes no fragments.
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
      <MenuItem
        key="homescreen"
        component="a"
        href={homeHref}
        onClick={closeMenu}
      >
        <ListItemIcon>
          <HomeFilled size={MENU_ICON_SIZE} aria-hidden />
        </ListItemIcon>
        <ListItemText>{homescreen}</ListItemText>
      </MenuItem>,
    )
  }
  const sections = appMenuSections(apps)
  const showsCells =
    sections.filter(({ cell }) => cell !== undefined).length > 1
  for (const section of sections) {
    const sectionKey = section.cell ?? "system"
    if (items.length > 0) items.push(<Divider key={`${sectionKey}-divider`} />)
    if (showsCells && section.cell !== undefined) {
      items.push(
        <ListSubheader
          key={`${sectionKey}-heading`}
          // The color of the menu, also on the lighter paper of a dark theme
          disableSticky
          sx={{ lineHeight: "32px", bgcolor: "transparent" }}
        >
          {section.cell}
        </ListSubheader>,
      )
    }
    for (const app of section.apps) {
      const isCurrent = app.key === currentApp
      items.push(
        <MenuItem
          key={app.key}
          component="a"
          href={app.href}
          target={app.openInNewTab ? "_blank" : undefined}
          rel={app.openInNewTab ? "noopener noreferrer" : undefined}
          selected={isCurrent}
          aria-current={isCurrent ? "page" : undefined}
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
          <ListItemIcon>
            <AppIcon app={app} size={MENU_ICON_SIZE} />
          </ListItemIcon>
          <ListItemText>{textIn(app.name, language)}</ListItemText>
        </MenuItem>,
      )
    }
  }
  return items
}

function hasModifier(event: MouseEvent): boolean {
  return event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0
}

/** The icon of an app; a neutral icon when it has none, or when it does not load */
function AppIcon({ app, size }: { app: NovaApp; size: number }) {
  const [failedIcon, setFailedIcon] = useState<string>()
  if (!app.icon || failedIcon === app.icon) {
    return <SpaceDashboardOutlined size={size} aria-hidden />
  }
  const icon = app.icon
  return (
    <Box
      component="img"
      src={icon}
      alt=""
      onError={() => setFailedIcon(icon)}
      sx={{
        display: "block",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: 1,
        objectFit: "contain",
      }}
    />
  )
}

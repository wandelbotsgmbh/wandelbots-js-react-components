import type { NovaApp } from "./apps/novaApps"

/**
 * Opens a link of the current app with the navigation of the app, such as
 * `router.push` of Next.js. `href` is the whole address, such as
 * `/cell/robot-pad/?motionGroup=0%40ur10e`; `pathInApp` is the part after the
 * root of the app, such as `/?motionGroup=0%40ur10e`, for an app with a base
 * path (`basePath` of Next.js).
 */
export type NavigateFunction = (href: string, pathInApp: string) => void

/** How the browser opens a page. An object, so that the tests can watch it. */
export const browserNavigation = {
  /** A normal page load in the same tab */
  assign(href: string): void {
    window.location.assign(href)
  },
  openTab(href: string): void {
    window.open(href, "_blank", "noopener")
  },
}

/**
 * The part of the address after the root of the app, or `undefined` for an
 * address outside the app.
 */
export function pathInApp(
  href: string,
  app: Pick<NovaApp, "href" | "baseUrl"> | undefined,
): string | undefined {
  if (!app || (href !== app.href && !href.startsWith(app.baseUrl))) {
    return undefined
  }
  const rest = href.slice(app.href.length)
  return rest.startsWith("/") ? rest : `/${rest}`
}

/**
 * Opens a link: in a new tab for `openInNewTab` (Documentation); a link of
 * the current app with `onNavigate`, when the app gives it; else with a
 * normal page load in the same tab.
 */
export function openLink(
  link: { readonly href: string; readonly openInNewTab?: boolean },
  {
    currentApp,
    onNavigate,
  }: { currentApp?: NovaApp; onNavigate?: NavigateFunction },
): void {
  if (link.openInNewTab) {
    browserNavigation.openTab(link.href)
    return
  }
  const path = onNavigate ? pathInApp(link.href, currentApp) : undefined
  if (onNavigate && path !== undefined) {
    onNavigate(link.href, path)
  } else {
    browserNavigation.assign(link.href)
  }
}

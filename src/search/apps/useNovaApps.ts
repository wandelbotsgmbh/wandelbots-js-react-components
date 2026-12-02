import { useMemo } from "react"
import { type NovaApp, type NovaAppsOptions, novaApps } from "./novaApps"

/**
 * The apps that the user may open (`novaApps`): NOVA's own system apps, and
 * in each cell NOVA's own cell apps and the installed apps. The same list for
 * the app menu of the header and for the search. It changes only when one of
 * the options changes: give the same arrays and the same `adjust` function
 * while they do not change.
 */
export function useNovaApps({
  cells,
  installedApps,
  session,
  origin,
  adjust,
}: NovaAppsOptions): NovaApp[] {
  return useMemo(
    () => novaApps({ cells, installedApps, session, origin, adjust }),
    [cells, installedApps, session, origin, adjust],
  )
}

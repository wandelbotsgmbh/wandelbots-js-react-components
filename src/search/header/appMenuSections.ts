import type { NovaApp } from "../apps/novaApps"

/** A part of the app menu: the system apps, or the apps of one cell */
export interface AppMenuSection {
  /** The cell of the apps; none for the system apps */
  readonly cell?: string
  readonly apps: readonly NovaApp[]
}

/**
 * The parts of the app menu: the system apps, then the apps of each cell,
 * each in the order of the list. A cell without apps that the user may open
 * has no part.
 */
export function appMenuSections(apps: readonly NovaApp[]): AppMenuSection[] {
  const system = apps.filter(({ cell }) => cell === undefined)
  const byCell = new Map<string, NovaApp[]>()
  for (const app of apps) {
    if (app.cell === undefined) continue
    const cellApps = byCell.get(app.cell) ?? []
    cellApps.push(app)
    byCell.set(app.cell, cellApps)
  }
  return [
    ...(system.length > 0 ? [{ apps: system }] : []),
    ...Array.from(byCell, ([cell, cellApps]) => ({ cell, apps: cellApps })),
  ]
}

import type { SearchEntryFor } from "../format/searchIndex"

/**
 * What the search knows of NOVA: the cells with their robot controllers,
 * motion groups and TCPs. An app fills it from its own data (Settings has
 * them from its sidebar), or with `loadNovaThings`.
 */
export interface NovaThings {
  /** The cells, in the order that the results show them */
  readonly cells: readonly NovaCell[]
}

/** A cell, with its robot controllers */
export interface NovaCell {
  /** The name of the cell, which is also its id */
  readonly name: string
  /** The description of the cell, a search word of its details page */
  readonly description?: string
  /** Without them, entries `for` robot controllers, motion groups and TCPs give no results in this cell */
  readonly controllers?: readonly NovaController[]
}

/** A robot controller, with its motion groups */
export interface NovaController {
  /** The name of the robot controller, which is also its id */
  readonly name: string
  /** As a row shows it, such as "ABB" or "Universal Robots" (`manufacturerLabel`) */
  readonly manufacturer?: string
  /** The model of its first motion group, such as "UniversalRobots_UR10e" */
  readonly model?: string
  /** The address of a physical robot controller */
  readonly ip?: string
  /** A virtual robot controller (a simulation), or a physical one; unknown when absent */
  readonly isVirtual?: boolean
  /** A robot controller that is not connected reports none */
  readonly motionGroups?: readonly NovaMotionGroup[]
}

/** A motion group, with its TCPs */
export interface NovaMotionGroup {
  /** Its number and its robot controller, such as "0@ur10e" */
  readonly id: string
  /** The model of the motion group, such as "UniversalRobots_UR10e" */
  readonly model?: string
  /** The TCPs of the motion group */
  readonly tcps?: readonly NovaTcp[]
}

/** A TCP of a motion group */
export interface NovaTcp {
  /** The key of the TCP in the description of its motion group */
  readonly id: string
  /** The name that the description gives it, when it has another one */
  readonly name?: string
}

/** A thing that an entry with `for` gives a result for, with the things above it */
export interface NovaThing {
  readonly kind: SearchEntryFor
  readonly cell: NovaCell
  readonly controller?: NovaController
  readonly motionGroup?: NovaMotionGroup
  readonly tcp?: NovaTcp
}

/** Each thing of a kind in the cells, in the order of the cells and of their lists */
export function thingsOfKind(
  kind: SearchEntryFor,
  cells: readonly NovaCell[],
): NovaThing[] {
  if (kind === "cell") return cells.map((cell) => ({ kind, cell }))
  return cells.flatMap((cell) =>
    (cell.controllers ?? []).flatMap((controller): NovaThing[] => {
      if (kind === "controller") return [{ kind, cell, controller }]
      return (controller.motionGroups ?? []).flatMap(
        (motionGroup): NovaThing[] =>
          kind === "motion-group"
            ? [{ kind, cell, controller, motionGroup }]
            : (motionGroup.tcps ?? []).map((tcp) => ({
                kind,
                cell,
                controller,
                motionGroup,
                tcp,
              })),
      )
    }),
  )
}

/** The name that a row shows for a TCP */
export function tcpName(tcp: NovaTcp): string {
  return tcp.name ?? tcp.id
}

/**
 * The motion group that carries the model of its robot controller: the one
 * with the lowest number ("0" of "0@ur10e"), as in NovaDeck.
 */
export function primaryMotionGroup<T extends { readonly id: string }>(
  motionGroups: readonly T[],
): T | undefined {
  return motionGroups.reduce<T | undefined>(
    (lowest, motionGroup) =>
      !lowest ||
      Number(motionGroupNumber(motionGroup.id)) <
        Number(motionGroupNumber(lowest.id))
        ? motionGroup
        : lowest,
    undefined,
  )
}

/** The number that the robot controller knows a motion group by: "0" of "0@ur10e" */
export function motionGroupNumber(id: string): string {
  return id.split("@")[0] ?? id
}

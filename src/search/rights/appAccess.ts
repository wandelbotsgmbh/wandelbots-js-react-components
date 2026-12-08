import { Capability } from "./capabilities"

/** A capability of the session, for every resource or for some of them */
export interface CapabilityEntry {
  /** The name of the capability, such as `can_operate_controllers` */
  readonly capability: string
  /** The resources (cells) that it is for. Absent or empty: for every resource. */
  readonly resource_ids?: readonly string[]
}

/**
 * The session of the user, as `GET /api/v2/session` returns it
 * (`SessionResponse` of nova-js): only the fields that the rights read.
 * `session_id` "default" is an instance without authorization: every right.
 */
export interface NovaSession {
  /** The id of the session; "default" on an instance without authorization */
  readonly session_id: string
  /**
   * The capabilities of the user. NOVA answers `null` on an instance
   * without authorization: no capabilities (the session id gives every right).
   */
  readonly capabilities: readonly CapabilityEntry[] | null
}

/** What `canAccessApp` reads of an app */
export type PermissionApp = {
  id: string
  name: string
  cellName?: string
}

/**
 * Apps always visible to everyone. Matched against both `id` and `name` so foundation
 * cell apps (stable id, translated name) and installed cell apps (stable name) are both covered.
 */
export const BASE_AVAILABLE_APPS = [
  "docs",
  "program-operator",
  "signals",
  "robot-pad",
] as const
const BASE_AVAILABLE_SET = new Set<string>(BASE_AVAILABLE_APPS)

/**
 * Required capability for global (non-cell) apps that are not in BASE_AVAILABLE_APPS.
 * Maps global app id to { capability, scope }.
 * - scope "instance": capability must exist (global or any resource)
 * - scope "any_cell": capability must exist for at least one cell
 */
const GLOBAL_APP_REQUIRED_CAPABILITY: Record<
  string,
  { capability: string; scope: "instance" | "any_cell" }
> = {
  appManager: { capability: Capability.CAN_MANAGE_APPS, scope: "any_cell" },
  api: { capability: Capability.CAN_MANAGE_CELLS, scope: "instance" },
  settings: { capability: Capability.CAN_MANAGE_CELLS, scope: "instance" },
}

/**
 * Check whether capabilities include a specific capability name.
 * If `resourceId` is provided, the capability must either be global (no resource_ids)
 * or include that resource.
 */
export function hasCapability(
  session: NovaSession | undefined,
  name: string,
  resourceId?: string,
): boolean {
  if (!session) return false
  if (session.session_id === "default") return true // If authz is disabled, grant all capabilities

  return (session.capabilities ?? []).some((entry) => {
    if (entry.capability !== name) return false
    // Global capability (no resource_ids) grants access to all resources
    if (!entry.resource_ids || entry.resource_ids.length === 0) return true
    // If no specific resource requested, any match counts
    if (!resourceId) return true
    return entry.resource_ids.includes(resourceId)
  })
}

/**
 * Check whether a capability exists for at least one resource.
 */
export function hasCapabilityForAnyResource(
  session: NovaSession | undefined,
  name: string,
): boolean {
  if (!session) return false
  if (session.session_id === "default") return true // If authz is disabled, grant all capabilities
  return (session.capabilities ?? []).some((entry) => entry.capability === name)
}

/**
 * Whether the user may open an app: the apps of `BASE_AVAILABLE_APPS` (a cell
 * app only in a cell that the user is assigned to), the App Store, the NOVA
 * API and Settings by their capabilities, an installed app with
 * `can_manage_apps` in its cell.
 */
export function canAccessApp(
  session: NovaSession | undefined,
  app: PermissionApp,
): boolean {
  if (BASE_AVAILABLE_SET.has(app.id) || BASE_AVAILABLE_SET.has(app.name)) {
    // Foundation apps still require cell assignment when they're cell-scoped.
    if (app.cellName) {
      return isAssignedToCell(session, app.cellName)
    }
    return true
  }

  const requirement = GLOBAL_APP_REQUIRED_CAPABILITY[app.id]
  if (requirement) {
    return hasCapabilityForAnyResource(session, requirement.capability)
  }

  // Installed (app-store) cell apps are Developer+ only. The OpenFGA model has no
  // finer-grained "use app" relation — can_access_apps is operator+, so the only
  // lever that excludes operators is can_manage_apps. Foundation apps (incl.
  // Program Operator) bypass this via BASE_AVAILABLE_APPS. Revisit when per-app
  // permissions land on the nova cloud side.
  if (app.cellName) {
    return hasCapability(session, Capability.CAN_MANAGE_APPS, app.cellName)
  }

  return false
}

/**
 * Check whether a user is assigned to (i.e. can access) a specific cell.
 * Used by the per-cell layout guard to render the "Instance not assigned" lockout.
 */
export function isAssignedToCell(
  session: NovaSession | undefined,
  cellName: string,
): boolean {
  return hasCapability(session, Capability.CAN_ACCESS_CELLS, cellName)
}

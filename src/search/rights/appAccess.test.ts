import { describe, expect, it } from "vitest"
import {
  type CapabilityEntry,
  canAccessApp,
  hasCapability,
  hasCapabilityForAnyResource,
  isAssignedToCell,
  type NovaSession,
} from "./appAccess"
import { Capability } from "./capabilities"

const global = (name: string): CapabilityEntry => ({ capability: name })
const scoped = (name: string, resources: string[]): CapabilityEntry => ({
  capability: name,
  resource_ids: resources,
})

/** Build a normal (authz-enabled) session with the given capabilities. */
const session = (...caps: CapabilityEntry[]): NovaSession => ({
  session_id: "some-session",
  capabilities: caps,
})

/** Session representing an authorization-disabled instance. */
const defaultSession: NovaSession = {
  session_id: "default",
  capabilities: [],
}

describe("hasCapability()", () => {
  it("returns false when session is undefined", () => {
    expect(hasCapability(undefined, Capability.CAN_ACCESS_SYSTEM)).toBe(false)
  })

  it("returns true for any capability when session_id is 'default'", () => {
    expect(hasCapability(defaultSession, Capability.CAN_ACCESS_SYSTEM)).toBe(
      true,
    )
  })

  it("returns false when the capability is not present", () => {
    expect(
      hasCapability(
        session(global(Capability.CAN_BACKUP_SYSTEM)),
        Capability.CAN_ACCESS_SYSTEM,
      ),
    ).toBe(false)
  })

  it("matches a global capability for any resource", () => {
    const s = session(global(Capability.CAN_OPERATE_CONTROLLERS))
    expect(hasCapability(s, Capability.CAN_OPERATE_CONTROLLERS)).toBe(true)
    expect(hasCapability(s, Capability.CAN_OPERATE_CONTROLLERS, "cellA")).toBe(
      true,
    )
  })

  it("treats an empty resource_ids array as global", () => {
    const s = session(scoped(Capability.CAN_ACCESS_APPS, []))
    expect(hasCapability(s, Capability.CAN_ACCESS_APPS, "cellA")).toBe(true)
  })

  it("scopes by resource_ids when a resourceId is requested", () => {
    const s = session(scoped(Capability.CAN_ACCESS_APPS, ["default"]))
    expect(hasCapability(s, Capability.CAN_ACCESS_APPS, "default")).toBe(true)
    expect(hasCapability(s, Capability.CAN_ACCESS_APPS, "other")).toBe(false)
  })

  it("accepts any-resource match when no resourceId is requested", () => {
    const s = session(scoped(Capability.CAN_ACCESS_APPS, ["cellA"]))
    expect(hasCapability(s, Capability.CAN_ACCESS_APPS)).toBe(true)
  })
})

describe("hasCapabilityForAnyResource()", () => {
  it("returns false when session is undefined", () => {
    expect(
      hasCapabilityForAnyResource(undefined, Capability.CAN_MANAGE_APPS),
    ).toBe(false)
  })

  it("returns true for any capability when session_id is 'default'", () => {
    expect(
      hasCapabilityForAnyResource(defaultSession, Capability.CAN_MANAGE_APPS),
    ).toBe(true)
  })

  it("returns false when the capability is absent", () => {
    expect(
      hasCapabilityForAnyResource(session(), Capability.CAN_MANAGE_APPS),
    ).toBe(false)
  })

  it("returns true for a global capability", () => {
    expect(
      hasCapabilityForAnyResource(
        session(global(Capability.CAN_MANAGE_APPS)),
        Capability.CAN_MANAGE_APPS,
      ),
    ).toBe(true)
  })

  it("returns true for a resource-scoped capability", () => {
    expect(
      hasCapabilityForAnyResource(
        session(scoped(Capability.CAN_MANAGE_APPS, ["cellA"])),
        Capability.CAN_MANAGE_APPS,
      ),
    ).toBe(true)
  })
})

describe("canAccessApp()", () => {
  it("always allows global base apps regardless of session", () => {
    expect(canAccessApp(undefined, { id: "docs", name: "Documentation" })).toBe(
      true,
    )
  })

  it("always allows all apps when session_id is 'default'", () => {
    expect(
      canAccessApp(defaultSession, { id: "appManager", name: "App Store" }),
    ).toBe(true)
  })

  it("allows foundation cell apps only for cells the user is assigned to", () => {
    // Foundation cell app: stable id, but `name` is translated per locale.
    const s = session(scoped(Capability.CAN_ACCESS_CELLS, ["default"]))
    expect(
      canAccessApp(s, { id: "signals", name: "Signale", cellName: "default" }),
    ).toBe(true)
    expect(
      canAccessApp(s, { id: "signals", name: "Signale", cellName: "other" }),
    ).toBe(false)
  })

  it("denies installed (app-store) cell apps for operators (no can_manage_apps)", () => {
    // Operator: assigned to the cell + can_access_apps, but no can_manage_apps.
    const s = session(
      scoped(Capability.CAN_ACCESS_CELLS, ["default"]),
      scoped(Capability.CAN_ACCESS_APPS, ["default"]),
    )
    expect(
      canAccessApp(s, {
        id: "defaultvscode",
        name: "vscode",
        cellName: "default",
      }),
    ).toBe(false)
  })

  it("allows installed cell apps for users with can_manage_apps (developer+)", () => {
    expect(
      canAccessApp(session(global(Capability.CAN_MANAGE_APPS)), {
        id: "defaultvscode",
        name: "vscode",
        cellName: "default",
      }),
    ).toBe(true)
  })

  it("scopes installed cell app access to the cell can_manage_apps is granted for", () => {
    const s = session(scoped(Capability.CAN_MANAGE_APPS, ["default"]))
    expect(
      canAccessApp(s, {
        id: "defaultvscode",
        name: "vscode",
        cellName: "default",
      }),
    ).toBe(true)
    expect(
      canAccessApp(s, {
        id: "othervscode",
        name: "vscode",
        cellName: "other",
      }),
    ).toBe(false)
  })

  it("keeps Program Operator visible to operators (base app)", () => {
    const s = session(scoped(Capability.CAN_ACCESS_CELLS, ["default"]))
    expect(
      canAccessApp(s, {
        id: "defaultprogram-operator",
        name: "program-operator",
        cellName: "default",
      }),
    ).toBe(true)
  })

  it("requires can_manage_apps on any cell for the App Store", () => {
    expect(
      canAccessApp(session(), { id: "appManager", name: "App Store" }),
    ).toBe(false)
    expect(
      canAccessApp(session(scoped(Capability.CAN_MANAGE_APPS, ["default"])), {
        id: "appManager",
        name: "App Store",
      }),
    ).toBe(true)
  })

  it("requires can_manage_cells for Settings", () => {
    expect(canAccessApp(session(), { id: "settings", name: "Setup" })).toBe(
      false,
    )
    expect(
      canAccessApp(session(global(Capability.CAN_MANAGE_CELLS)), {
        id: "settings",
        name: "Setup",
      }),
    ).toBe(true)
  })
})

describe("isAssignedToCell()", () => {
  it("requires can_access_cells for the cell", () => {
    const s = session(scoped(Capability.CAN_ACCESS_CELLS, ["default"]))
    expect(isAssignedToCell(s, "default")).toBe(true)
    expect(isAssignedToCell(s, "other")).toBe(false)
    expect(isAssignedToCell(undefined, "default")).toBe(false)
  })

  it("grants all access when session_id is 'default'", () => {
    expect(isAssignedToCell(defaultSession, "any-cell")).toBe(true)
  })
})

// NOVA answers "capabilities": null on an instance without authorization
describe("a session with capabilities: null", () => {
  const withoutList: NovaSession = {
    session_id: "some-session",
    capabilities: null,
  }
  const withoutAuthorization: NovaSession = {
    session_id: "default",
    capabilities: null,
  }

  it("has no capability, unless the instance has no authorization", () => {
    expect(hasCapability(withoutList, Capability.CAN_ACCESS_SYSTEM)).toBe(false)
    expect(
      hasCapability(withoutList, Capability.CAN_ACCESS_CELLS, "default"),
    ).toBe(false)
    expect(
      hasCapabilityForAnyResource(withoutList, Capability.CAN_MANAGE_APPS),
    ).toBe(false)
    expect(
      hasCapability(
        withoutAuthorization,
        Capability.CAN_MANAGE_APPS,
        "default",
      ),
    ).toBe(true)
    expect(
      hasCapabilityForAnyResource(
        withoutAuthorization,
        Capability.CAN_MANAGE_APPS,
      ),
    ).toBe(true)
  })

  it("opens only the apps that need no right", () => {
    expect(
      canAccessApp(withoutList, { id: "docs", name: "Documentation" }),
    ).toBe(true)
    expect(canAccessApp(withoutList, { id: "settings", name: "Setup" })).toBe(
      false,
    )
    expect(isAssignedToCell(withoutList, "default")).toBe(false)
  })
})

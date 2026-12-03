/** The capabilities of a session. Mirrors the relation names in service-manager/skaffold.openfga.yaml. */
export const Capability = {
  CAN_ACCESS_SYSTEM: "can_access_system",
  CAN_BACKUP_SYSTEM: "can_backup_system",
  CAN_UPDATE_SYSTEM: "can_update_system",
  CAN_RESTORE_SYSTEM: "can_restore_system",
  CAN_MANAGE_LICENSE: "can_manage_license",
  CAN_MANAGE_CLOUD_CONNECTION: "can_manage_cloud_connection",
  CAN_MANAGE_CELLS: "can_manage_cells",
  CAN_ACCESS_LICENSE: "can_access_license",
  CAN_ACCESS_APPS: "can_access_apps",
  CAN_MANAGE_APPS: "can_manage_apps",
  CAN_OPERATE_BUS_IOS: "can_operate_bus_ios",
  CAN_MANAGE_BUS_IOS: "can_manage_bus_ios",
  CAN_OPERATE_CONTROLLERS: "can_operate_controllers",
  CAN_MANAGE_CONTROLLERS: "can_manage_controllers",
  CAN_OPERATE_PROGRAMS: "can_operate_programs",
  CAN_MANAGE_PROGRAMS: "can_manage_programs",
  CAN_ACCESS_CELLS: "can_access_cells",
  CAN_READ_COLLISION_WORLD: "can_read_collision_world",
  CAN_WRITE_COLLISION_WORLD: "can_write_collision_world",
  CAN_PLAN_MOTION: "can_plan_motion",
  CAN_READ_OBJECTS: "can_read_objects",
  CAN_WRITE_OBJECTS: "can_write_objects",
  CAN_OPERATE_VIRTUAL_CONTROLLERS: "can_operate_virtual_controllers",
} as const

/** The name of a capability, as the session and the API spec (`x-scope`) write it */
export type CapabilityName = (typeof Capability)[keyof typeof Capability]

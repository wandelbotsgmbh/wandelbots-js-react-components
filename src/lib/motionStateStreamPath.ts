/**
 * How often NOVA sends the motion state, in ms: about 30 times a second.
 * Asked for no rate, NOVA sends it every controller cycle, about 125 times a
 * second for a virtual UR5e. A busy page (a CI runner draws 3D in software)
 * handles fewer of them while the robot moves, and the rest queue up: the 3D
 * view and the pose readouts then show the robot seconds late, and more so
 * the longer it moves. The 3D robot smooths between the states.
 */
const MOTION_STATE_RESPONSE_RATE_MS = 33

/** The websocket path of a motion group's state, at a rate a page follows */
export function motionStateStreamPath(
  cellId: string,
  controllerId: string,
  motionGroupId: string,
) {
  return `/cells/${cellId}/controllers/${controllerId}/motion-groups/${motionGroupId}/state-stream?response_rate=${MOTION_STATE_RESPONSE_RATE_MS}`
}

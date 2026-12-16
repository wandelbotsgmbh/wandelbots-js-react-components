import { useThree } from "@react-three/fiber"
import {
  type DHParameter,
  JointTypeEnum,
  type MotionGroupState,
} from "@wandelbots/nova-js/v2"
import type React from "react"
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react"
import type { Group, Object3D, Quaternion } from "three"
import { useAutorun } from "../../utils/hooks"
import { collectJoints } from "../../robots/robotModelLogic"

export type SceneLinearAxisAnimatorHandle = {
  /**
   * Re-scan the linear axis group for joints and re-apply the current
   * position. Must be called whenever the (async-loaded) model mounts its
   * meshes into the scene, since the group ref callback only fires when the
   * outer group itself mounts — not when its children appear later.
   */
  recollectJoints: () => void
}

type SceneLinearAxisAnimatorProps = {
  rapidlyChangingMotionState: MotionGroupState
  dhParameters: DHParameter[]
  chainOffsetPosition?: [number, number, number]
  chainOffsetQuaternion?: Quaternion
  onTranslationChanged?: (joints: Object3D[], jointValues: number[]) => void
  children: React.ReactNode
}

/**
 * Applies the incoming motion state to the linear axis, as-is.
 *
 * This component performs no smoothing: it renders exactly the pose it is
 * given. If damped/spring transitions are desired, run the motion state
 * through {@link useSmoothedMotionState} before passing it here.
 */
const SceneLinearAxisAnimator = forwardRef<
  SceneLinearAxisAnimatorHandle,
  SceneLinearAxisAnimatorProps
>(function SceneLinearAxisAnimator(
  {
    rapidlyChangingMotionState,
    dhParameters,
    chainOffsetPosition,
    chainOffsetQuaternion,
    onTranslationChanged,
    children,
  },
  ref,
) {
  const groupRef = useRef<Group | null>(null)
  const jointObjects = useRef<Object3D[]>([])
  const jointValues = useRef<number[]>(
    rapidlyChangingMotionState.joint_position.filter(
      (value): value is number => value !== undefined,
    ),
  )
  const { invalidate } = useThree()
  const motionStateRef = useRef(rapidlyChangingMotionState)
  motionStateRef.current = rapidlyChangingMotionState

  function setGroupRef(group: Group | null) {
    groupRef.current = group
    if (!group) return

    recollectJoints()
  }

  /**
   * (Re)scan the linear axis group for joints and re-apply the current
   * position. Safe to call repeatedly — exposed via the imperative handle so
   * it can be triggered when the async model finishes mounting.
   */
  function recollectJoints() {
    if (!groupRef.current) return

    jointObjects.current = collectJoints(groupRef.current)

    // Set initial position
    setTranslation()
    invalidate()
  }

  // No deps array: re-expose the current closure each render so ref-triggered
  // calls never apply positions using stale dhParameters / props.
  useImperativeHandle(ref, () => ({ recollectJoints }))

  function setTranslation() {
    const values = jointValues.current

    if (onTranslationChanged) {
      onTranslationChanged(jointObjects.current, values)
    } else {
      // For linear axes, we apply translation instead of rotation
      for (const [index, object] of jointObjects.current.entries()) {
        const dhParam = dhParameters[index]
        // Only a prismatic row translates. A mixed chain does reach this
        // component (SceneMotionGroup routes on the first row's type
        // alone); translating a revolute joint of it would slide the link
        // along its own axis instead of leaving it at the rest pose
        // SceneRobotModel drew it in.
        if (dhParam?.type !== JointTypeEnum.PrismaticJoint) continue
        const translationSign = dhParam.reverse_rotation_direction ? -1 : 1

        // Apply linear translation along the joint node's own Y axis, which
        // SceneRobotModel's rest-frame hoist leaves pointing along the rail.
        // Convert from millimeters to meters
        object.position.y = (translationSign * (values[index] || 0)) / 1000
      }
    }
  }

  // Single path for applying new joint values — works for both MobX and plain props
  function applyMotionState(state: MotionGroupState) {
    jointValues.current = state.joint_position.filter(
      (value): value is number => value !== undefined,
    )
    setTranslation()
    invalidate()
  }

  /**
   * MobX path: autorun tracks observable reads inside the callback.
   */
  useAutorun(() => {
    applyMotionState(motionStateRef.current)
  })

  /**
   * Plain-prop path: a new motion state object, which MobX does not track.
   * Applied here, not in a requestAnimationFrame per message: those never
   * run in a backgrounded tab, so they would pile up while it is hidden.
   */
  // biome-ignore lint/correctness/useExhaustiveDependencies: applies the new state only
  useEffect(() => {
    applyMotionState(rapidlyChangingMotionState)
  }, [rapidlyChangingMotionState])

  return (
    <group
      ref={setGroupRef}
      position={chainOffsetPosition}
      quaternion={chainOffsetQuaternion}
    >
      {children}
    </group>
  )
})

export default SceneLinearAxisAnimator

import type { Pose } from "@wandelbots/nova-js/v2"
import { useEffect, useState } from "react"
import { apiPoseOf } from "../../../src/components/cellFrames/cellMotionGroup"
import type { PlaygroundInstance } from "../instance"
import type { LiveMotionGroup } from "./liveMotionGroup"

/** The joints with which a motion group's flange reaches the target */
export type TargetGhost = {
  /** The solution nearest to the robot's joints; null when out of reach */
  joints: number[] | null
  /** Why the inverse kinematics failed */
  error?: string
}

// Waits for the drag to rest a little before it asks the instance
const DEBOUNCE_MS = 120

/**
 * The joints of each motion group for a target in nova_world, from the
 * instance's inverse kinematics (POST /cells/{cell}/kinematic/inverse): a
 * computation, which moves no robot. The request gives the model (whose
 * kinematics include the chain offset) and its base plate in nova_world as
 * the mounting, so the target goes in as it is, and the robot's live joints
 * as the reference: the first solution is the nearest.
 */
export function useTargetGhosts(
  instance: PlaygroundInstance,
  motionGroups: LiveMotionGroup[],
  target: Pose | null,
): Record<string, TargetGhost> {
  const [ghosts, setGhosts] = useState<Record<string, TargetGhost>>({})

  useEffect(() => {
    if (!target) {
      setGhosts({})
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      for (const motionGroup of motionGroups) {
        const { description, state } = motionGroup.source
        instance.nova.api.kinematics
          .inverseKinematics(instance.cellId, {
            motion_group_model: description.motion_group_model,
            tcp_poses: [target],
            mounting: apiPoseOf(motionGroup.frames.base),
            reference_joint_position: [...state.joint_position],
          })
          .then(
            (response) => ({ joints: response.joints[0]?.[0] ?? null }),
            (error: unknown) => ({
              joints: null,
              error: error instanceof Error ? error.message : String(error),
            }),
          )
          .then((ghost) => {
            if (cancelled) return
            setGhosts((current) => ({
              ...current,
              [motionGroup.motionGroupId]: ghost,
            }))
          })
      }
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [instance, motionGroups, target])

  return ghosts
}

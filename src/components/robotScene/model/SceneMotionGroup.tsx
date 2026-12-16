import { JointTypeEnum } from "@wandelbots/nova-js/v2"
import type React from "react"
import { useEffect, useMemo, useState } from "react"

import { externalizeComponent } from "../../../externalizeComponent"
import {
  SceneLinearAxisExact,
  type SceneLinearAxisProps,
} from "./SceneLinearAxis"
import { SceneRobotExact, type SceneRobotProps } from "./SceneRobot"
import { useFrameSmoothedMotionState } from "./useFrameSmoothedMotionState"

export type SceneMotionGroupProps = {
  instanceUrl: string
  inverseSolver?: string | null
} & (SceneRobotProps | SceneLinearAxisProps)

/**
 * Picks the right visualizer for the motion group (robot, turntable or linear
 * axis) and renders it at exactly the pose it is given — no smoothing.
 *
 * For spring-damped transitions, use {@link SceneMotionGroup}.
 */
export const SceneMotionGroupExact: React.FC<SceneMotionGroupProps> =
  externalizeComponent((props: SceneMotionGroupProps) => {
    const { inverseSolver, dhParameters, ...rest } = props

    /**
     * Joint type to find out - in combination with inverseSolver - whether the
     * active robot is a turn table
     */
    const [jointType, setJointType] = useState<JointTypeEnum>(
      JointTypeEnum.RevoluteJoint,
    )

    /**
     * Sets the joint type according to delivered dh parameter type
     */
    useEffect(() => {
      if (dhParameters.length) {
        setJointType(dhParameters[0].type ?? JointTypeEnum.RevoluteJoint)
      }
    }, [dhParameters])

    /**
     * The turntable models return inverseSolver = null - however these models
     * should be rendered with SceneRobot instead of SceneLinearAxis
     */
    const isTurnTable = useMemo(() => {
      return inverseSolver === null && jointType === JointTypeEnum.RevoluteJoint
    }, [inverseSolver, jointType])

    /**
     * Linear axis check
     */
    const isLinearAxis = useMemo(() => {
      return (
        inverseSolver === null && jointType === JointTypeEnum.PrismaticJoint
      )
    }, [inverseSolver, jointType])

    /**
     * Robot differentiation for readability reasons
     */
    const isRobot = useMemo(() => {
      return !!inverseSolver
    }, [inverseSolver])

    if (isRobot || isTurnTable) {
      return <SceneRobotExact dhParameters={dhParameters} {...rest} />
    }

    if (isLinearAxis) {
      return <SceneLinearAxisExact dhParameters={dhParameters} {...rest} />
    }

    return null
  })

/**
 * Motion group visualizer with built-in spring smoothing of the joint stream.
 *
 * Thin wrapper that runs the incoming motion state through the spring of
 * {@link useSmoothedMotionState}, stepped in the canvas's frame loop so that
 * each drawn frame shows the spring at its own time, and renders
 * {@link SceneMotionGroupExact}. It is the batteries-included default;
 * drop down to `SceneMotionGroupExact` when you need to control or
 * disable smoothing.
 */
export const SceneMotionGroup: React.FC<SceneMotionGroupProps> =
  externalizeComponent((props: SceneMotionGroupProps) => {
    const smoothedMotionState = useFrameSmoothedMotionState(
      props.rapidlyChangingMotionState,
    )

    return (
      <SceneMotionGroupExact
        {...props}
        rapidlyChangingMotionState={smoothedMotionState}
      />
    )
  })

export default SceneMotionGroup

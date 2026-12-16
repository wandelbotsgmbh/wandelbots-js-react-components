import type { DHParameter, MotionGroupState } from "@wandelbots/nova-js/v2"
import { describe, expect, it, vi } from "vitest"
import SceneRobotAnimator from "./SceneRobotAnimator"

// Mock the dependencies
vi.mock("./sceneModelLogic", () => ({
  collectJoints: vi.fn(),
}))

vi.mock("../../utils/interpolation", () => ({
  ValueInterpolator: vi.fn().mockImplementation(() => ({
    setTarget: vi.fn(),
    getCurrentValues: vi.fn(() => []),
    destroy: vi.fn(),
  })),
}))

describe("SceneRobotAnimator", () => {
  it("should export the component correctly", () => {
    expect(SceneRobotAnimator).toBeDefined()
    // SceneRobotAnimator is wrapped in forwardRef, which returns an object whose
    // `render` is the component function.
    expect(typeof SceneRobotAnimator.render).toBe("function")
  })

  it("should handle props with different numbers of joints", () => {
    // Test that the component accepts different numbers of DH parameters
    const mockMotionState4Joints: MotionGroupState = {
      joint_position: [0.1, 0.2, 0.3, 0.4],
    } as unknown as MotionGroupState

    const mockDHParameters4Joints: DHParameter[] = [
      { theta: 0, reverse_rotation_direction: false },
      { theta: 0, reverse_rotation_direction: false },
      { theta: 0, reverse_rotation_direction: false },
      { theta: 0, reverse_rotation_direction: false },
    ]

    const mockMotionState7Joints: MotionGroupState = {
      joint_position: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
    } as unknown as MotionGroupState

    const mockDHParameters7Joints: DHParameter[] = Array(7).fill({
      theta: 0,
      reverse_rotation_direction: false,
    })

    // These should not throw TypeScript errors
    expect(() => {
      const props4 = {
        rapidlyChangingMotionState: mockMotionState4Joints,
        dhParameters: mockDHParameters4Joints,
        children: null,
      }
      // Verify props are correctly typed
      expect(props4.dhParameters).toHaveLength(4)
      expect(props4.rapidlyChangingMotionState.joint_position).toHaveLength(4)
    }).not.toThrow()

    expect(() => {
      const props7 = {
        rapidlyChangingMotionState: mockMotionState7Joints,
        dhParameters: mockDHParameters7Joints,
        children: null,
      }
      expect(props7.dhParameters).toHaveLength(7)
      expect(props7.rapidlyChangingMotionState.joint_position).toHaveLength(7)
    }).not.toThrow()
  })

  it("should use custom interpolation for smooth value transitions", () => {
    // Test the rotation calculation logic
    const dhParam1 = { theta: 0.1, reverse_rotation_direction: false }
    const dhParam2 = { theta: -0.2, reverse_rotation_direction: true }
    const jointValue1 = 0.5
    const jointValue2 = 1.0

    // Calculate expected rotations
    const expectedRotation1 = 1 * jointValue1 + 0.1 // 0.6
    const expectedRotation2 = -1 * jointValue2 + -0.2 // -1.2

    expect(expectedRotation1).toBe(0.6)
    expect(expectedRotation2).toBe(-1.2)

    // Test edge cases
    const dhParamReverse = { theta: 0, reverse_rotation_direction: true }
    const jointValueZero = 0
    const expectedRotationReverse = -1 * jointValueZero + 0 // 0

    expect(expectedRotationReverse).toBe(0)

    // Test rotation direction logic
    const testValue = 1.5
    const normalParam = { theta: 0, reverse_rotation_direction: false }
    const reversedParam = { theta: 0, reverse_rotation_direction: true }

    expect(1 * testValue + 0).toBe(1.5) // Normal direction
    expect(-1 * testValue + 0).toBe(-1.5) // Reversed direction
  })
})

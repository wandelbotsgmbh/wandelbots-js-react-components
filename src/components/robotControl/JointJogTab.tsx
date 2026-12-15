import Stack from "@mui/material/Stack"
import { type ReactNode, useRef, useState } from "react"
import type { JogDirection } from "../jogging/jogHandle"
import { JoggingJointSlider } from "../jogging/joint/JoggingJointSlider"
import { AngleUnitRow } from "./AngleUnitRow"
import type {
  RobotControlAngleUnit,
  RobotControlJoints,
} from "./RobotControlPanel"
import { Section, SectionDivider } from "./Section"
import { VelocityRow } from "./VelocityRow"

/**
 * The Joint tab: the unit of the angles (revolute joints only), a slider
 * per joint across its limits, and the velocity.
 * One joint jogs at a time: the jogging joint is kept in a ref, which
 * changes at once, so a second finger on another slider in the same frame
 * jogs nothing; the other sliders show as unavailable meanwhile. Under the
 * sliders it says why jogging is off, when the app gives a reason.
 *
 * `jogDisabled` turns off the sliders, which move the robot; the velocity
 * and the unit stay the user's to set. `disabled` turns off all of them.
 */
export function JointJogTab({
  joints,
  angleUnit,
  onAngleUnitChange,
  disabled,
  jogDisabled,
  disabledReason,
}: {
  joints: RobotControlJoints
  /** The unit of revolute joints and their velocity */
  angleUnit: RobotControlAngleUnit
  onAngleUnitChange: (unit: RobotControlAngleUnit) => void
  disabled: boolean
  jogDisabled: boolean
  /** Why jogging is off, as the panel shows it */
  disabledReason?: ReactNode
}) {
  const jogging = useRef<number | null>(null)
  const [active, setActive] = useState<number | null>(null)

  function start(index: number, direction: JogDirection) {
    if (jogging.current !== null && jogging.current !== index) return
    jogging.current = index
    setActive(index)
    joints.onJogStart(index, direction)
  }

  function stop(index: number) {
    if (jogging.current !== index) return
    jogging.current = null
    setActive(null)
    joints.onJogStop()
  }

  return (
    <>
      {!joints.linear && (
        <>
          <Section>
            <AngleUnitRow
              angleUnit={angleUnit}
              onChange={onAngleUnitChange}
              disabled={disabled}
            />
          </Section>
          <SectionDivider />
        </>
      )}
      <Section>
        {/* The limits beside the rails leave room for a knob at a limit */}
        <Stack sx={{ gap: "8px" }}>
          {joints.joints.map((joint, index) => (
            <JoggingJointSlider
              // The index is the joint's identity: joints never reorder
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              key={index}
              label={`J${index + 1}`}
              name={joint.name}
              value={joint.value}
              min={joint.min}
              max={joint.max}
              linear={joints.linear}
              angleUnit={angleUnit}
              onJogStart={(direction) => start(index, direction)}
              onJogStop={() => stop(index)}
              disabled={
                disabled || jogDisabled || (active !== null && active !== index)
              }
            />
          ))}
        </Stack>
        {disabledReason}
      </Section>
      <SectionDivider />
      <Section>
        <VelocityRow
          // A joint's velocity shows as a translation's (mm/s) or a
          // rotation's (°/s, or rad/s with the angles in rad)
          motion={joints.linear ? "translate" : "rotate"}
          angleUnit={angleUnit}
          velocity={joints.velocity}
          onChange={joints.onVelocityChange}
          disabled={disabled}
        />
      </Section>
    </>
  )
}

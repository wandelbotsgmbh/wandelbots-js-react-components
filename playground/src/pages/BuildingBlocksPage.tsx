import { Button } from "@wandelbots/hui"
import {
  ColorsBlue900,
  ColorsGreen100,
  ColorsGreen500,
  ColorsGreen800,
  ColorsGreen900,
  ColorsLightBlue100,
  ColorsLightBlue700,
  ColorsLightBlue900,
  ColorsRed100,
  ColorsRed500,
  ColorsRed800,
  ColorsRed900,
} from "@wandelbots/design-tokens"
import { JointTypeEnum } from "@wandelbots/nova-js/v2"
import {
  type AxisControlComponentColors,
  JoggingCartesianAxisControl,
  JoggingGizmo,
  JoggingGizmoOrientation,
  JoggingJointValueControl,
  type JoggingStore,
  LoadingCover,
  LoadingErrorMessage,
  NoMotionGroupModal,
  VelocitySlider,
  VelocitySliderLabel,
} from "@wandelbots/wandelbots-js-react-components"
import { observer } from "mobx-react-lite"
import { type ReactNode, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Quaternion, Vector3 } from "three"
import { Card } from "../../../src/missing-in-hui/Card"
import { Text } from "../../../src/missing-in-hui/Text"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "../../../src/missing-in-hui/ToggleGroup"
import { startJogging, stopJogging, useJoggingStore } from "../connections"
import { FitCamera, MotionGroupModel, Viewport } from "../scene"
import type { PageProps } from "."

/**
 * The small parts alone, to check their look. The parts that move the robot
 * or show its values use a JoggingStore of the selected motion group.
 */
export function BuildingBlocksPage({ instance, motionGroup }: PageProps) {
  const jogging = useJoggingStore(instance, motionGroup.motionGroupId)
  const store = jogging.value

  function withStore(render: (store: JoggingStore) => ReactNode) {
    return store ? (
      render(store)
    ) : (
      <DemoBox>
        <LoadingCover message="Loading jogging" error={jogging.error} />
      </DemoBox>
    )
  }

  const cartesian = (
    <Section
      title="JoggingCartesianAxisControl"
      description="Moves the TCP along the axis while a button is pressed, and shows the TCP position. The colors are from the design tokens."
    >
      {withStore((store) => (
        <CartesianAxisControls store={store} />
      ))}
    </Section>
  )
  const gizmo = (
    <Section
      title="JoggingGizmo and JoggingGizmoOrientation"
      description="Moves the TCP along an axis while a handle is held (Translate), or turns it about one (Rotate): an axis of the world, or of the tool. JoggingGizmoOrientation in the 3D view turns the gizmo like the camera: orbit the view, and the gizmo turns with it."
    >
      {withStore((store) => (
        <Gizmos store={store} motionGroup={motionGroup} />
      ))}
    </Section>
  )
  const joint = (
    <Section
      title="JoggingJointValueControl"
      description="Moves a joint while a button is pressed, and shows its position and limits."
    >
      {withStore((store) => (
        <JointValueControls store={store} />
      ))}
    </Section>
  )
  const velocity = (
    <Section
      title="VelocitySlider and VelocitySliderLabel"
      description="The velocity of the JoggingStore: with the default label, with a custom label, and the label alone."
    >
      {withStore((store) => (
        <VelocitySliders store={store} />
      ))}
    </Section>
  )
  const loadingCover = (
    <Section
      title="LoadingCover and LoadingErrorMessage"
      description="Loading, loading for a long time (the text shows after softTimeout), an error, and the error message alone."
    >
      <LoadingCoverStates />
    </Section>
  )
  const modal = (
    <Section
      title="NoMotionGroupModal"
      description="The modal that an app shows when the cell has no motion group. It has no close button of its own."
    >
      <NoMotionGroupModalButton baseUrl={instance.url} />
    </Section>
  )

  // Two columns on a wide screen (MUI's lg: 1200 px), so that most parts
  // fit on one screen
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="box-border grid grid-cols-1 items-start gap-6 p-6 min-[1200px]:grid-cols-2">
        <div className="flex flex-col gap-6">
          {cartesian}
          {gizmo}
          {velocity}
          {modal}
        </div>
        <div className="flex flex-col gap-6">
          {joint}
          {loadingCover}
        </div>
      </div>
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card as="section" className="p-6">
      <div className="flex flex-col gap-4">
        <div>
          <Text variant="h6" as="h2">
            {title}
          </Text>
          <Text variant="body2" tone="secondary">
            {description}
          </Text>
        </div>
        {children}
      </div>
    </Card>
  )
}

/** A box of a fixed size for parts that fill their parent */
function DemoBox({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <Text variant="caption" tone="secondary">
          {label}
        </Text>
      )}
      <div className="relative box-border h-[170px] w-[300px] overflow-hidden rounded-lg border border-solid border-border">
        {children}
      </div>
    </div>
  )
}

/** Axis colors from the design tokens (the default colors of the library are internal) */
function axisColors(
  background: string,
  button: string,
  pressed: string,
  text: string,
): AxisControlComponentColors {
  return {
    color: text,
    labelColor: text,
    backgroundColor: background,
    borderColor: background,
    buttonBackgroundColor: {
      default: button,
      hovered: button,
      disabled: button,
      pressed,
    },
  }
}

const AXES = [
  {
    axis: "x",
    colors: axisColors(ColorsRed800, ColorsRed500, ColorsRed900, ColorsRed100),
  },
  {
    axis: "y",
    colors: axisColors(
      ColorsGreen800,
      ColorsGreen500,
      ColorsGreen900,
      ColorsGreen100,
    ),
  },
  {
    axis: "z",
    colors: axisColors(
      ColorsLightBlue900,
      ColorsLightBlue700,
      ColorsBlue900,
      ColorsLightBlue100,
    ),
  },
] as const

function AxisLabel({ children }: { children: ReactNode }) {
  return <Text className="text-2xl">{children}</Text>
}

const CartesianAxisControls = observer(({ store }: { store: JoggingStore }) => {
  // Without an inverse solver (a linear axis or a turntable), the TCP cannot
  // move along an axis: JoggingPanel then has no cartesian tab
  const disabled = store.isLocked || store.inverseSolver === null

  function tcpPosition(index: number) {
    const position =
      store.jogger.motionStream.rapidlyChangingMotionState.tcp_pose?.position
    const value = position?.[index]
    return value === undefined ? "–" : `${value.toFixed(1)} mm`
  }

  return (
    <div className="flex flex-row flex-wrap items-end gap-8">
      <div className="flex flex-col gap-4">
        {AXES.map(({ axis, colors }, index) => (
          <JoggingCartesianAxisControl
            key={axis}
            colors={colors}
            label={<AxisLabel>{axis.toUpperCase()}</AxisLabel>}
            getDisplayedValue={() => tcpPosition(index)}
            startJogging={(direction) =>
              startJogging(store, { axis, direction })
            }
            stopJogging={() => stopJogging(store)}
            disabled={disabled}
          />
        ))}
      </div>
      <div className="flex flex-col gap-4">
        <Text variant="caption" tone="secondary">
          Disabled, and with activeJoggingDirection "+"
        </Text>
        <JoggingCartesianAxisControl
          colors={AXES[0].colors}
          label={<AxisLabel>X</AxisLabel>}
          getDisplayedValue={() => tcpPosition(0)}
          startJogging={() => {}}
          stopJogging={() => {}}
          disabled
        />
        <JoggingCartesianAxisControl
          colors={AXES[0].colors}
          label={<AxisLabel>X</AxisLabel>}
          getDisplayedValue={() => tcpPosition(0)}
          startJogging={() => {}}
          stopJogging={() => {}}
          activeJoggingDirection="+"
        />
      </div>
    </div>
  )
})

type Motion = "translate" | "rotate"
type Frame = "world" | "tool"

/**
 * The orientation of the TCP, the frame of jogging along the tool's axes.
 * JoggingGizmo calls it every animation frame, so it turns with the tool
 * while it jogs. NOVA gives it as a rotation vector in the world frame, the
 * frame of the gizmo's frameQuaternion.
 */
function useToolFrame(store: JoggingStore) {
  return useMemo(() => {
    const turn = new Quaternion()
    const axis = new Vector3()
    return () => {
      const [x = 0, y = 0, z = 0] =
        store.jogger.motionStream.rapidlyChangingMotionState.tcp_pose
          ?.orientation ?? []
      const angle = Math.hypot(x, y, z)
      if (angle < 1e-9) return turn.identity()
      return turn.setFromAxisAngle(
        axis.set(x / angle, y / angle, z / angle),
        angle,
      )
    }
  }, [store])
}

const Gizmos = observer(
  ({
    store,
    motionGroup,
  }: {
    store: JoggingStore
    motionGroup: PageProps["motionGroup"]
  }) => {
    const orientation = useRef<Quaternion | null>(null)
    const [motion, setMotion] = useState<Motion>("translate")
    const [frame, setFrame] = useState<Frame>("world")
    const toolFrame = useToolFrame(store)
    // Without an inverse solver, the TCP cannot move along an axis
    const disabled = store.isLocked || store.inverseSolver === null

    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-row flex-wrap items-center gap-6">
          <ToggleGroup
            size="small"
            value={motion}
            onValueChange={(value) => setMotion(value as Motion)}
            aria-label="Motion"
          >
            <ToggleGroupItem value="translate">Translate</ToggleGroupItem>
            <ToggleGroupItem value="rotate">Rotate</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup
            size="small"
            value={frame}
            onValueChange={(value) => setFrame(value as Frame)}
            aria-label="Move along the axes of"
          >
            <ToggleGroupItem value="world">World</ToggleGroupItem>
            <ToggleGroupItem value="tool">Tool</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex flex-row flex-wrap items-start gap-6">
          <div className="relative box-border size-[260px] overflow-hidden rounded-lg border border-solid border-border">
            <Viewport>
              <FitCamera>
                {(refit) => (
                  <MotionGroupModel
                    motionGroup={motionGroup}
                    onModelLoaded={refit}
                  />
                )}
              </FitCamera>
              {/* Anywhere in the 3D view: it translates NOVA's Z up itself */}
              <JoggingGizmoOrientation target={orientation} />
            </Viewport>
          </div>
          {/* The gizmo fills the box around it */}
          <div className="size-[200px]">
            <JoggingGizmo
              orientation={orientation}
              frameQuaternion={frame === "tool" ? toolFrame : undefined}
              motion={motion}
              onJogStart={(axis, direction) =>
                startJogging(store, {
                  axis,
                  direction,
                  rotate: motion === "rotate",
                  tool: frame === "tool",
                })
              }
              onJogStop={() => stopJogging(store)}
              disabled={disabled}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Text variant="caption" tone="secondary">
              Disabled, and with activeHandle X+ (Rx+ when rotating)
            </Text>
            <div className="size-[120px]">
              <JoggingGizmo
                orientation={orientation}
                motion={motion}
                onJogStart={() => {}}
                onJogStop={() => {}}
                disabled
              />
            </div>
            <div className="size-[120px]">
              <JoggingGizmo
                orientation={orientation}
                motion={motion}
                onJogStart={() => {}}
                onJogStop={() => {}}
                activeHandle={{ axis: "x", direction: "+" }}
              />
            </div>
          </div>
        </div>
      </div>
    )
  },
)

const JointValueControls = observer(({ store }: { store: JoggingStore }) => {
  const revolute = store.jointType === JointTypeEnum.RevoluteJoint

  function jointProps(index: number) {
    const limits =
      store.motionGroupDescription.operation_limits.auto_limits?.joints?.[index]
        ?.position
    return {
      useDegree: revolute,
      lowerLimit: limits?.lower_limit,
      upperLimit: limits?.upper_limit,
      getValue: () =>
        store.jogger.motionStream.rapidlyChangingMotionState.joint_position[
          index
        ],
    }
  }

  return (
    <div className="flex flex-row flex-wrap gap-8">
      <div className="flex w-[260px] flex-col gap-2">
        <Text variant="caption" tone="secondary">
          Joint 1
        </Text>
        <JoggingJointValueControl
          {...jointProps(0)}
          startJogging={(direction) =>
            startJogging(store, { joint: 0, direction })
          }
          stopJogging={() => stopJogging(store)}
          disabled={store.isLocked}
        />
      </div>
      <div className="flex w-[260px] flex-col gap-2">
        <Text variant="caption" tone="secondary">
          Joint 2, disabled
        </Text>
        <JoggingJointValueControl
          {...jointProps(1)}
          startJogging={() => {}}
          stopJogging={() => {}}
          disabled
        />
      </div>
    </div>
  )
})

const VelocitySliders = observer(({ store }: { store: JoggingStore }) => (
  <div className="flex max-w-[480px] flex-col gap-4">
    <VelocitySlider
      store={store}
      useDegree
      velocity={store.velocityInDisplayUnits(true)}
      min={store.minVelocityInDisplayUnits(true)}
      max={store.maxVelocityInDisplayUnits(true)}
      onVelocityChange={store.setVelocityFromSlider}
    />
    <VelocitySlider
      store={store}
      useDegree={false}
      velocity={store.velocityInDisplayUnits(false)}
      min={store.minVelocityInDisplayUnits(false)}
      max={store.maxVelocityInDisplayUnits(false)}
      onVelocityChange={store.setVelocityFromSlider}
      renderValue={(value) => (
        <VelocitySliderLabel value={`v = ${value} mm/s`} />
      )}
    />
    <div className="self-start">
      <VelocitySliderLabel value="ω = 30 °/s" />
    </div>
  </div>
))

const EXAMPLE_ERROR = new Error(
  "Example error: the controller did not answer within 5 seconds",
)
const OTHER_EXAMPLE_ERROR = new Error("Example error: the model is missing")

function LoadingCoverStates() {
  return (
    <div className="flex flex-row flex-wrap gap-4">
      <DemoBox label="Loading">
        {/* A long softTimeout keeps the text for a slow load hidden */}
        <LoadingCover message="Loading the robot" softTimeout={3_600_000} />
      </DemoBox>
      <DemoBox label="Slow (after softTimeout)">
        <LoadingCover message="Loading the robot" softTimeout={1} />
      </DemoBox>
      <DemoBox label="Error">
        <LoadingCover message="Loading the robot" error={EXAMPLE_ERROR} />
      </DemoBox>
      <DemoBox label="LoadingErrorMessage">
        <LoadingErrorMessage
          loadingMessage="Loading the robot"
          error={OTHER_EXAMPLE_ERROR}
        />
      </DemoBox>
    </div>
  )
}

function NoMotionGroupModalButton({ baseUrl }: { baseUrl: string }) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <Button onClick={() => setOpen(true)}>Show NoMotionGroupModal</Button>
      {open && (
        <>
          <NoMotionGroupModal baseUrl={baseUrl} />
          {/*
           * Over the modal, which cannot close itself. In a live region: the
           * modal of Base UI hides the rest of the page from screen readers
           * (and from the role queries of Playwright), but not live regions.
           */}
          {createPortal(
            <div aria-live="polite">
              <Button
                variant="secondary"
                onClick={() => setOpen(false)}
                // On a surface: HUI's secondary button is transparent glass
                className="fixed top-0 right-0 z-[1301] m-4 bg-background"
              >
                Close the modal
              </Button>
            </div>,
            document.body,
          )}
        </>
      )}
    </div>
  )
}

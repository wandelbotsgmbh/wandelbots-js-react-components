import { cn, Switch } from "@wandelbots/hui"
import {
  type DHParameter,
  JointTypeEnum,
  type MotionGroupState,
} from "@wandelbots/nova-js/v2"
import {
  LoadingCover,
  SupportedLinearAxis,
  SupportedLinearAxisExact,
  SupportedRobot,
  SupportedRobotExact,
} from "@wandelbots/wandelbots-js-react-components"
import { useEffect, useRef, useState } from "react"
import { Text } from "../../../src/missing-in-hui/Text"
import { TextField } from "../../../src/missing-in-hui/TextField"
import { useAsync } from "../connections"
import type { PlaygroundInstance } from "../instance"
import { FitCamera, ViewPanel, Viewport } from "../scene"
import type { PageProps } from "."

/**
 * The motion group models of the instance in a list, and the selected model
 * in a 3D view (SupportedRobot or SupportedLinearAxis), in its home joints.
 */
export function ModelsPage({ instance, motionGroup }: PageProps) {
  const models = useAsync("models", () =>
    instance.nova.api.motionGroupModels.getMotionGroupModels(),
  )
  const [filter, setFilter] = useState("")
  const [selectedModel, setSelectedModel] = useState<string>()
  const modelNames = models.value ?? []
  // At the start, the model of the selected motion group
  const model =
    selectedModel ??
    (modelNames.includes(motionGroup.modelFromController)
      ? motionGroup.modelFromController
      : modelNames[0])
  const shownNames = modelNames.filter((name) =>
    name.toLowerCase().includes(filter.trim().toLowerCase()),
  )

  // Shows the selected model in the list: in the center at the start
  const selectedItem = useRef<HTMLButtonElement>(null)
  const scrolledOnce = useRef(false)
  useEffect(() => {
    if (!model || !selectedItem.current) return
    selectedItem.current.scrollIntoView({
      block: scrolledOnce.current ? "nearest" : "center",
    })
    scrolledOnce.current = true
  }, [model])

  return (
    <div className="absolute inset-0 flex flex-row">
      <div className="flex w-[320px] shrink-0 flex-col border-0 border-r border-solid border-border bg-background">
        <div className="box-border flex flex-col gap-2 p-4">
          <TextField
            label="Filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          <Text variant="body2" tone="secondary">
            {models.value
              ? `${shownNames.length} of ${modelNames.length} models`
              : "Loading the models..."}
          </Text>
        </div>
        <div className="box-border flex flex-1 flex-col overflow-y-auto py-1">
          {shownNames.map((name) => (
            <button
              type="button"
              key={name}
              ref={name === model ? selectedItem : undefined}
              onClick={() => setSelectedModel(name)}
              className={cn(
                "box-border w-full shrink-0 cursor-pointer appearance-none border-0 bg-transparent px-4 py-2 text-left text-sm leading-[1.43] text-foreground [font-family:inherit] outline-none hover:bg-accent focus-visible:bg-accent",
                name === model &&
                  "bg-menu-item-selected hover:bg-menu-item-selected",
              )}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="relative min-w-0 flex-1">
        {model ? (
          <ModelView key={model} instance={instance} model={model} />
        ) : (
          <LoadingCover message="Loading the models" error={models.error} />
        )}
      </div>
    </div>
  )
}

function ModelView({
  instance,
  model,
}: {
  instance: PlaygroundInstance
  model: string
}) {
  const [exact, setExact] = useState(false)
  const loaded = useAsync(model, (name) => loadModel(instance, name))
  const shown = loaded.value

  if (!shown) {
    return <LoadingCover message={`Loading ${model}`} error={loaded.error} />
  }

  const modelProps = {
    modelFromController: model,
    dhParameters: shown.dhParameters,
    rapidlyChangingMotionState: shown.motionState,
    // defaultGetModel with the client of the instance (and its access token)
    getModel: instance.getModel,
  }

  return (
    <>
      <Viewport>
        <FitCamera>
          {(refit) => {
            if (shown.kind === "linear axis") {
              return exact ? (
                <SupportedLinearAxisExact
                  {...modelProps}
                  postModelRender={refit}
                />
              ) : (
                <SupportedLinearAxis {...modelProps} postModelRender={refit} />
              )
            }
            return exact ? (
              <SupportedRobotExact {...modelProps} postModelRender={refit} />
            ) : (
              <SupportedRobot {...modelProps} postModelRender={refit} />
            )
          }}
        </FitCamera>
      </Viewport>
      <ViewPanel>
        <Text variant="subtitle2">{model}</Text>
        <Text variant="body2" tone="secondary">
          {KIND_TEXTS[shown.kind]}, {shown.dhParameters.length} joints, in its{" "}
          {shown.homeJoints
            ? "home joints"
            : "zero joints (the instance has no home joints)"}
        </Text>
        <Switch
          checked={exact}
          onCheckedChange={setExact}
          label={
            shown.kind === "linear axis"
              ? "Exact (SupportedLinearAxisExact)"
              : "Exact (SupportedRobotExact)"
          }
          labelPlacement="end"
        />
      </ViewPanel>
    </>
  )
}

type ModelKind = "robot" | "turntable" | "linear axis"

const KIND_TEXTS: Record<ModelKind, string> = {
  robot: "Robot: SupportedRobot",
  turntable: "Turntable: SupportedRobot",
  "linear axis": "Linear axis: SupportedLinearAxis",
}

/** The API omits values that are 0 */
const EMPTY_DH_PARAMETER: DHParameter = {
  a: 0,
  d: 0,
  alpha: 0,
  theta: 0,
  reverse_rotation_direction: false,
}

/** The kinematics and the home joints of a motion group model */
async function loadModel({ nova }: PlaygroundInstance, model: string) {
  const [kinematics, homeJoints] = await Promise.all([
    nova.api.motionGroupModels.getMotionGroupKinematicModel(model),
    nova.api.motionGroupModels
      .getMotionGroupHomejoints(model)
      .catch(() => undefined),
  ])
  const dhParameters = (kinematics.dh_parameters ?? []).map((parameter) => ({
    ...EMPTY_DH_PARAMETER,
    ...parameter,
  }))
  // The API can return more home joints than the model has
  const joints = dhParameters.map((_, index) => homeJoints?.[index] ?? 0)

  return {
    dhParameters,
    homeJoints: homeJoints?.length ? homeJoints : undefined,
    kind: modelKind(kinematics.inverse_solver, dhParameters),
    motionState: standstillState(joints),
  }
}

/**
 * As MotionGroupVisualizer decides it: a model without an inverse solver
 * (null) is a linear axis or a turntable, by the type of its first joint
 */
function modelKind(
  inverseSolver: string | null | undefined,
  dhParameters: DHParameter[],
): ModelKind {
  if (inverseSolver !== null) return "robot"
  return dhParameters[0]?.type === JointTypeEnum.PrismaticJoint
    ? "linear axis"
    : "turntable"
}

/** A motion state that stands still in the given joint positions */
function standstillState(joints: number[]): MotionGroupState {
  return {
    motion_group: "",
    controller: "",
    joint_position: joints,
    joint_limit_reached: { limit_reached: joints.map(() => false) },
    standstill: true,
    sequence_number: 0,
    timestamp: new Date().toISOString(),
    description_revision: 0,
  }
}

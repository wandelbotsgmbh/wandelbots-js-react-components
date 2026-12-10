import { ZeroGravityTertiaryMain } from "@wandelbots/design-tokens"
import {
  CollisionSceneRenderer,
  JoggingPanel,
  SafetyZonesRenderer,
} from "@wandelbots/wandelbots-js-react-components"
import { useState } from "react"
import { AdornedSelect } from "../../../src/missing-in-hui/AdornedSelect"
import { Text } from "../../../src/missing-in-hui/Text"
import { useAsync } from "../connections"
import {
  FitCamera,
  MotionGroupModel,
  NovaCoordinates,
  ViewPanel,
  Viewport,
  ViewWithSidePanel,
} from "../scene"
import type { PageProps } from "."

/**
 * The robot with the safety zones of its motion group description and a
 * collision setup of the cell, next to the JoggingPanel.
 */
export function SafetyPage({ instance, motionGroup }: PageProps) {
  const collisionSetups = useAsync(instance.cellId, (cellId) =>
    instance.nova.api.storeCollisionSetups.listStoredCollisionSetups(cellId),
  )
  const setupIds = Object.keys(collisionSetups.value ?? {})
  const [selectedSetupId, setSelectedSetupId] = useState<string>()
  const setupId = selectedSetupId ?? setupIds[0]
  const setup = setupId ? collisionSetups.value?.[setupId] : undefined
  const safetyZoneCount = Object.keys(motionGroup.safetyZones ?? {}).length

  function renderSetupNote() {
    if (collisionSetups.error !== undefined) {
      return `The collision setups could not load: ${String(collisionSetups.error)}`
    }
    if (!collisionSetups.value) return "Loading the collision setups..."
    if (setupIds.length === 0) {
      return `The cell "${instance.cellId}" has no stored collision setups.`
    }
    return `${Object.keys(setup?.colliders ?? {}).length} colliders`
  }

  const view = (
    <>
      <Viewport>
        {/* The camera fits the robot, the safety zones and the colliders */}
        <FitCamera>
          {(refit) => (
            <>
              <MotionGroupModel
                motionGroup={motionGroup}
                onModelLoaded={refit}
              />
              <NovaCoordinates>
                <SafetyZonesRenderer
                  safetyZones={motionGroup.safetyZones}
                  dhParameters={motionGroup.dhParameters}
                />
                {setup && (
                  <CollisionSceneRenderer
                    scene={setup}
                    meshChildrenProvider={() => (
                      <meshStandardMaterial
                        color={ZeroGravityTertiaryMain}
                        opacity={0.5}
                        transparent
                      />
                    )}
                  />
                )}
              </NovaCoordinates>
            </>
          )}
        </FitCamera>
      </Viewport>
      <ViewPanel>
        <Text variant="subtitle2">Safety zones</Text>
        <Text variant="body2" tone="secondary">
          {safetyZoneCount > 0
            ? `${safetyZoneCount} safety zones in the description of ${motionGroup.motionGroupId}`
            : `The description of ${motionGroup.motionGroupId} has no safety zones.`}
        </Text>
        <Text variant="subtitle2" className="mt-2">
          Collision setup
        </Text>
        {setupIds.length > 0 && setupId && (
          <AdornedSelect
            aria-label="Collision setup"
            value={setupId}
            onValueChange={setSelectedSetupId}
            items={setupIds.map((id) => ({ value: id, label: id }))}
          />
        )}
        <Text variant="body2" tone="secondary">
          {renderSetupNote()}
        </Text>
      </ViewPanel>
    </>
  )

  return (
    <ViewWithSidePanel
      view={view}
      panel={
        <JoggingPanel
          nova={instance.nova}
          motionGroupId={motionGroup.motionGroupId}
          cellId={instance.cellId}
          className="h-full"
        />
      }
    />
  )
}

import {
  AppHeader,
  type ConnectedMotionGroup,
  SafetyBar,
} from "@wandelbots/wandelbots-js-react-components"
import { observer } from "mobx-react-lite"
import { AdornedSelect } from "../../src/missing-in-hui/AdornedSelect"
import { Text } from "../../src/missing-in-hui/Text"
import type { PlaygroundInstance } from "./instance"
import { isPageId, PAGES, type PageId, pageById } from "./pages"

type TopBarProps = {
  instance: PlaygroundInstance
  page: PageId
  onPageChange: (page: PageId) => void
  /** All motion groups of the cell, undefined while they load */
  motionGroupIds: string[] | undefined
  /** The selected motion group, undefined when the cell has none */
  motionGroupId: string | undefined
  onMotionGroupChange: (motionGroupId: string) => void
  /** The selected motion group, undefined while it connects */
  motionGroup: ConnectedMotionGroup | undefined
}

/**
 * The top bar of every page: AppHeader (its app menu switches the pages), the
 * motion group select and the SafetyBar of the selected motion group.
 */
export const TopBar = observer(function TopBar({
  instance,
  page,
  onPageChange,
  motionGroupIds = [],
  motionGroupId,
  onMotionGroupChange,
  motionGroup,
}: TopBarProps) {
  const current = pageById(page)
  // A motion group of the URL that is not in the cell stays visible
  const options =
    motionGroupId && !motionGroupIds.includes(motionGroupId)
      ? [...motionGroupIds, motionGroupId]
      : motionGroupIds

  return (
    <div className="flex flex-row items-center gap-4 border-0 border-b border-solid border-border bg-background pr-4">
      <AppHeader
        appIcon={current.icon}
        appName={current.name}
        apps={PAGES.map(({ id, name, icon }) => ({ id, name, icon }))}
        onAppSelect={(app) => {
          if (isPageId(app.id)) onPageChange(app.id)
        }}
        className="min-w-0 flex-1"
      />

      <Text variant="body2" tone="secondary" noWrap>
        {instance.url}, cell "{instance.cellId}"
      </Text>

      <AdornedSelect
        placeholder="Motion group"
        value={motionGroupId ?? ""}
        onValueChange={onMotionGroupChange}
        disabled={options.length === 0}
        items={options.map((id) => ({
          value: id,
          label: motionGroupIds.includes(id) ? id : `${id} (not in the cell)`,
        }))}
        className="w-auto min-w-[220px]"
      />

      {motionGroup && (
        <SafetyBar
          isVirtual={motionGroup.isVirtual}
          motionGroupId={motionGroup.motionGroupId}
          operationMode={motionGroup.controllerState.operation_mode}
          safetyState={motionGroup.controllerState.safety_state}
        />
      )}
    </div>
  )
})

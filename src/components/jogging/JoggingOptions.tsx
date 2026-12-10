import { cn } from "@wandelbots/hui"
import { observer } from "mobx-react-lite"
import { useTranslation } from "react-i18next"
import { AdornedSelect } from "../../missing-in-hui/AdornedSelect"
import { CircularProgress } from "../../missing-in-hui/Progress"
import {
  ORIENTATION_IDS,
  type IncrementOptionId,
  type JoggingStore,
  type OrientationId,
} from "./JoggingStore"

export const JoggingOptions = observer(
  ({ store, useDegree }: { store: JoggingStore; useDegree: boolean }) => {
    const { t } = useTranslation()
    const joggingOptions: React.ReactElement[] = []

    function translateOrientation(orientation: OrientationId): string {
      switch (orientation) {
        case "coordsys":
          return t("Jogging.Orientation.coordsys")
        case "tool":
          return t("Jogging.Orientation.tool")
        default:
          return orientation
      }
    }

    if (store.showCoordSystemSelect) {
      joggingOptions.push(
        <AdornedSelect
          key="coord"
          label={t("Jogging.CoordinateSystem.hlb")}
          value={store.selectedCoordSystemId}
          onValueChange={(value) => store.setSelectedCoordSystemId(value)}
          items={store.coordSystems.map((cs) => ({
            value: cs.coordinate_system,
            label:
              cs.name && store.coordSystemCountByName[cs.name] > 1
                ? `${cs.name} / ${cs.coordinate_system}`
                : cs.name || cs.coordinate_system,
          }))}
        />,
      )
    }

    if (store.showTcpSelect) {
      joggingOptions.push(
        <AdornedSelect
          key="tcp"
          label="TCP"
          value={store.selectedTcpId}
          onValueChange={(value) => {
            store.requestTcpChange(value).catch((err) => {
              console.error("Failed to change TCP:", err)
            })
          }}
          disabled={store.tcpChangeInProgress}
          endAdornment={
            store.tcpChangeInProgress ? (
              <CircularProgress size={16} />
            ) : undefined
          }
          items={store.tcps.map((tcp) => ({ value: tcp.id, label: tcp.id }))}
        />,
      )
    }

    if (store.showOrientationSelect) {
      joggingOptions.push(
        <AdornedSelect
          key="orientation"
          label={t("Jogging.Cartesian.Orientation.lb")}
          value={store.selectedOrientation}
          onValueChange={(value) =>
            store.setSelectedOrientation(value as OrientationId)
          }
          items={ORIENTATION_IDS.map((orientationId) => ({
            value: orientationId,
            label: translateOrientation(orientationId),
          }))}
        />,
      )
    }

    if (store.showIncrementSelect) {
      joggingOptions.push(
        <AdornedSelect
          key="increment"
          label={t("Jogging.Increment.hlb")}
          value={store.activeDiscreteIncrement?.id || "continuous"}
          onValueChange={(value) =>
            store.setSelectedIncrementId(value as IncrementOptionId)
          }
          items={[
            {
              value: "continuous",
              label: t("Jogging.Increment.Continuous.dd"),
            },
            ...(store.selectedOrientation === "tool"
              ? []
              : store.discreteIncrementOptions.map((inc) => ({
                  value: inc.id,
                  label: useDegree ? `${inc.degrees}°` : `${inc.mm}mm`,
                }))),
          ]}
        />,
      )
    }

    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
      <div
        data-testid="jogging-options"
        aria-label="jogging-options"
        className="grid auto-rows-min grid-cols-2 gap-4"
      >
        {joggingOptions.map((select, idx) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: pre-biome code
            key={idx}
            className={cn(
              "min-w-0",
              joggingOptions.length % 2 === 1 &&
                idx === joggingOptions.length - 1 &&
                "col-span-2",
            )}
          >
            {select}
          </div>
        ))}
      </div>
    )
  },
)

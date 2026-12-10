import { observer } from "mobx-react-lite"
import { useTranslation } from "react-i18next"
import { Text } from "../../missing-in-hui/Text"
import type { JoggingStore } from "./JoggingStore"

type Props = {
  store: JoggingStore
}

export const StreamStateSection = observer(({ store }: Props) => {
  const { t } = useTranslation()

  const statusStream =
    store.jogger.motionStream.rapidlyChangingMotionState.execute?.details?.state
      ?.kind ?? "KIND_UNKNOWN"

  return (
    <div className="flex flex-row justify-between text-foreground">
      {/* Smaller than body2 */}
      <Text variant="body2" className="text-xs leading-[1.2]">
        {t("Jogging.StreamStateSection.lb")}
      </Text>
      <Text
        variant="body2"
        className="text-xs leading-[1.2]"
        data-testid={statusStream}
      >
        {t(`Jogging.StreamStateSection.${statusStream}.lb`)}
      </Text>
    </div>
  )
})

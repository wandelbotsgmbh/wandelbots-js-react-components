import { Button } from "@wandelbots/hui"
import { observer } from "mobx-react-lite"
import { useTranslation } from "react-i18next"
import { Alert } from "../../missing-in-hui/Alert"
import type { JoggingStore } from "./JoggingStore"

export const JoggingBlocked = observer(({ store }: { store: JoggingStore }) => {
  const { t } = useTranslation()

  return (
    // Over the whole panel (the panel is `relative`)
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
    <div
      data-testid="jogging-blocked"
      aria-label="jogging-blocked"
      className="absolute inset-0 z-[1201] flex items-start justify-start bg-[rgba(15,15,15,0.88)] text-white"
    >
      <div className="m-4 flex w-full flex-col gap-4">
        <Alert title={t("Jogging.Blocked.ti")}>{t("Jogging.Blocked.lb")}</Alert>

        <Button variant="secondary" onClick={() => store.unblock()}>
          {t("Jogging.Blocked.Reenable.bt")}
        </Button>
      </div>
    </div>
  )
})

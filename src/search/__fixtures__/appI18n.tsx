import i18next, { type i18n } from "i18next"
import { useTranslation } from "react-i18next"

/** A text of the app's own i18n, which the library does not have */
export const APP_TEXT = "Servo on"

/**
 * The i18n of an app, with its own I18nextProvider around the app, as Robot
 * Pad has it. The text is in the default namespace and in the namespace
 * "app", for a provider with `defaultNS="app"`.
 */
export async function createAppI18n(): Promise<i18n> {
  const instance = i18next.createInstance()
  const texts = { "App.Servo.lb": APP_TEXT }
  await instance.init({
    lng: "en",
    ns: ["translation", "app"],
    resources: { en: { translation: texts, app: texts } },
  })
  return instance
}

/** The app's provider without and with a namespace of its own */
export const APP_DEFAULT_NAMESPACES = [undefined, "app"] as const

/**
 * A part of the app inside a part of the library, such as the servo switch
 * of Robot Pad in the header: it shows a text of the nearest I18nextProvider
 */
export function AppText({ testId }: { testId: string }) {
  const { t } = useTranslation()
  return <span data-testid={testId}>{t("App.Servo.lb")}</span>
}

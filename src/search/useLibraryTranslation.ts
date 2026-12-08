import { useTranslation } from "react-i18next"
import { i18n } from "../i18n/config"

/**
 * The texts of the library: its own i18n with its own namespace, also inside
 * the I18nextProvider of an app. Without a named namespace, react-i18next
 * takes the `defaultNS` of the nearest provider, which can be the one of the
 * app. The parts of the search do not use `externalizeComponent`: its
 * provider would also give the library's i18n to the parts of the app inside
 * them. The part runs again when the language changes.
 */
export function useLibraryTranslation() {
  return useTranslation("translations", { i18n })
}

import type { LanguageText, LanguageWords } from "./format/searchIndex"

/**
 * The text in a language: "de-CH" takes "de-CH", else "de", else the English
 * text, which every text has.
 */
export function textIn(text: LanguageText, language: string): string {
  const base = language.split("-")[0] ?? language
  return text[language] ?? text[base] ?? text.en
}

/**
 * The words of every language, each once: the search finds an entry by the
 * keywords of every language, "Sicherung" also on an English page.
 */
export function wordsOfAllLanguages(
  words: LanguageWords | undefined,
): string[] {
  if (!words) return []
  return [
    ...new Set(
      Object.values(words)
        .flat()
        .map((word) => word.trim())
        .filter((word) => word !== ""),
    ),
  ]
}

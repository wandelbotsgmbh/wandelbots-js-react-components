import type { AppScope } from "../apps/novaApps"
import type { SearchIndexEntry } from "./searchIndex"

/**
 * The limits and patterns of the JSON schema, for the check without a schema
 * validator. A test compares them with the schema file, so the two cannot
 * drift apart.
 */
export const SCHEMA_RULES = {
  maxEntries: 500,
  idPattern: "^[a-z0-9][a-z0-9._-]{0,99}$",
  languagePattern: "^[a-z]{2}(-[A-Z]{2})?$",
  maxTitleLength: 200,
  maxKeywordsPerLanguage: 50,
  maxKeywordLength: 100,
  maxLinkLength: 2000,
  linkPattern: "^(?![A-Za-z][A-Za-z0-9+.-]*:)(?!/)(?!.*\\.\\.)[^\\s\\\\]*$",
  capabilityPattern: "^[a-z][a-z_]*$",
  iconPattern: "^[A-Za-z0-9]+$",
} as const

// As a JSON schema validator reads a pattern: a regular expression with the
// "u" flag, not anchored unless the pattern is
const ID = new RegExp(SCHEMA_RULES.idPattern, "u")
const LANGUAGE = new RegExp(SCHEMA_RULES.languagePattern, "u")
const LINK = new RegExp(SCHEMA_RULES.linkPattern, "u")
const CAPABILITY = new RegExp(SCHEMA_RULES.capabilityPattern, "u")
const ICON = new RegExp(SCHEMA_RULES.iconPattern, "u")

const FILE_FIELDS = new Set(["$schema", "version", "entries"])
const ENTRY_FIELDS = new Set([
  "id",
  "kind",
  "for",
  "title",
  "keywords",
  "link",
  "capability",
  "icon",
])
const KINDS = new Set(["page", "details", "action", "search"])
const FORS = new Set(["cell", "controller", "motion-group", "tcp"])

/** Why an entry is left out, or why the file gives no entries */
export interface SearchIndexProblem {
  /** Where it is, such as `entries[3].link`; `""` for the file as a whole */
  readonly at: string
  /** The index of the entry that is left out; none when the whole file is wrong */
  readonly entry?: number
  /** What is wrong, in English */
  readonly message: string
}

/** The result of `checkSearchIndex` */
export interface SearchIndexCheck {
  /** The entries that follow the format, in the order of the file. None when the file is wrong as a whole. */
  readonly entries: SearchIndexEntry[]
  /** One problem for each entry that is left out, or one for the whole file */
  readonly problems: SearchIndexProblem[]
}

/** What `checkSearchIndex` needs to know about the app of the file */
export interface SearchIndexCheckOptions {
  /**
   * The scope of the app that serves the file. In the file of a system app,
   * an entry with `{cell}` in its link needs a `for`: the app has no cell.
   */
  readonly scope?: AppScope
}

/**
 * Checks a search index by the rules of the JSON schema, without a schema
 * validator. A wrong entry is left out, with one problem. A file that is
 * wrong as a whole gives no entries and one problem.
 *
 * Two rules of the schema are only in its descriptions, because a JSON
 * schema cannot check them: an `id` is unique in the file (a later entry with
 * the same id is left out), and `{cell}` in an entry of a system app needs a
 * `for` (only with `scope: "system"`).
 */
export function checkSearchIndex(
  data: unknown,
  options: SearchIndexCheckOptions = {},
): SearchIndexCheck {
  const fileProblem = checkFile(data)
  if (fileProblem) return { entries: [], problems: [fileProblem] }

  const entries: SearchIndexEntry[] = []
  const problems: SearchIndexProblem[] = []
  const ids = new Set<string>()
  const list = (data as { entries: readonly unknown[] }).entries
  list.forEach((entry, index) => {
    const problem =
      checkEntry(entry, options.scope) ??
      (ids.has((entry as SearchIndexEntry).id)
        ? { at: "id", message: "an earlier entry has the same id" }
        : undefined)
    if (problem) {
      problems.push({
        at: `entries[${index}]${problem.at ? `.${problem.at}` : ""}`,
        entry: index,
        message: problem.message,
      })
      return
    }
    entries.push(entry as SearchIndexEntry)
    ids.add((entry as SearchIndexEntry).id)
  })
  return { entries, problems }
}

interface Problem {
  at: string
  message: string
}

function checkFile(data: unknown): Problem | undefined {
  if (!isObject(data)) return { at: "", message: "the file is not an object" }
  const unknown = Object.keys(data).find((key) => !FILE_FIELDS.has(key))
  if (unknown !== undefined) return { at: unknown, message: "unknown field" }
  if (data.version !== 1) return { at: "version", message: "must be 1" }
  if (!Array.isArray(data.entries)) {
    return { at: "entries", message: "must be a list" }
  }
  if (data.entries.length > SCHEMA_RULES.maxEntries) {
    return {
      at: "entries",
      message: `more than ${SCHEMA_RULES.maxEntries} entries`,
    }
  }
  if (data.$schema !== undefined && typeof data.$schema !== "string") {
    return { at: "$schema", message: "must be a text" }
  }
  return undefined
}

function checkEntry(entry: unknown, scope?: AppScope): Problem | undefined {
  if (!isObject(entry)) return { at: "", message: "an entry is not an object" }
  const unknown = Object.keys(entry).find((key) => !ENTRY_FIELDS.has(key))
  if (unknown !== undefined) return { at: unknown, message: "unknown field" }

  const { id, kind, title, keywords, link, capability, icon } = entry
  const needs = entry.for
  if (typeof id !== "string" || !ID.test(id)) {
    return {
      at: "id",
      message:
        "must be 1 to 100 small letters, digits, '.', '_' or '-', starting with a letter or digit",
    }
  }
  if (typeof kind !== "string" || !KINDS.has(kind)) {
    return { at: "kind", message: "must be page, details, action or search" }
  }
  if (needs !== undefined && (typeof needs !== "string" || !FORS.has(needs))) {
    return {
      at: "for",
      message: "must be cell, controller, motion-group or tcp",
    }
  }
  const titleProblem = checkLanguageText(title, "title")
  if (titleProblem) return titleProblem
  if (keywords !== undefined) {
    const keywordsProblem = checkLanguageWords(keywords, "keywords")
    if (keywordsProblem) return keywordsProblem
  }
  if (kind === "search") {
    const searchProblem = checkSearchKeywords(keywords)
    if (searchProblem) return searchProblem
  }
  if (
    typeof link !== "string" ||
    !hasLength(link, 0, SCHEMA_RULES.maxLinkLength) ||
    !LINK.test(link)
  ) {
    return {
      at: "link",
      message:
        "must stay inside the app: no scheme, no '/' at the start, no '..', no spaces or backslashes",
    }
  }
  if (
    capability !== undefined &&
    (typeof capability !== "string" || !CAPABILITY.test(capability))
  ) {
    return { at: "capability", message: "must be the name of a capability" }
  }
  if (icon !== undefined && (typeof icon !== "string" || !ICON.test(icon))) {
    return { at: "icon", message: "must be the name of an icon" }
  }
  return checkPlaceholders(kind, needs, link, scope)
}

/**
 * A `search` entry shows only when the first word of the search is one of
 * its keywords: it needs at least one language, each with at least one word.
 * The keywords have the format of `checkLanguageWords` already.
 */
function checkSearchKeywords(keywords: unknown): Problem | undefined {
  const lists = isObject(keywords) ? Object.entries(keywords) : []
  if (lists.length === 0) {
    return {
      at: "keywords",
      message:
        "a search entry needs keywords with at least one word: it shows only by its keywords",
    }
  }
  const empty = lists.find(
    ([, words]) => Array.isArray(words) && words.length === 0,
  )
  if (empty) {
    return {
      at: `keywords.${empty[0]}`,
      message: "a search entry needs at least one word in each language",
    }
  }
  return undefined
}

/** The rules of the schema between `kind`, `for` and the placeholders of the link */
function checkPlaceholders(
  kind: string,
  needs: unknown,
  link: string,
  scope?: AppScope,
): Problem | undefined {
  if (kind === "details" && needs === undefined) {
    return { at: "for", message: "a details entry needs a for" }
  }
  if (kind === "search") {
    if (!link.includes("{query}")) {
      return { at: "link", message: "a search entry needs {query}" }
    }
    if (needs !== undefined) {
      return { at: "for", message: "a search entry has no for" }
    }
  } else if (link.includes("{query}")) {
    return { at: "link", message: "only a search entry has {query}" }
  }
  if (link.includes("{tcp}") && needs !== "tcp") {
    return { at: "link", message: "{tcp} needs for: tcp" }
  }
  if (
    link.includes("{motionGroup}") &&
    needs !== "motion-group" &&
    needs !== "tcp"
  ) {
    return {
      at: "link",
      message: "{motionGroup} needs for: motion-group or tcp",
    }
  }
  if (
    link.includes("{controller}") &&
    needs !== "controller" &&
    needs !== "motion-group" &&
    needs !== "tcp"
  ) {
    return {
      at: "link",
      message: "{controller} needs for: controller, motion-group or tcp",
    }
  }
  if (scope === "system" && link.includes("{cell}") && needs === undefined) {
    return { at: "link", message: "in a system app, {cell} needs a for" }
  }
  return undefined
}

function checkLanguageText(value: unknown, at: string): Problem | undefined {
  if (!isObject(value)) {
    return { at, message: "must be an object with a text per language" }
  }
  if (value.en === undefined) {
    return { at, message: "needs the English text (en)" }
  }
  for (const [language, text] of Object.entries(value)) {
    if (!LANGUAGE.test(language)) {
      return { at: `${at}.${language}`, message: "unknown language code" }
    }
    if (
      typeof text !== "string" ||
      !hasLength(text, 1, SCHEMA_RULES.maxTitleLength)
    ) {
      return {
        at: `${at}.${language}`,
        message: `must be a text of 1 to ${SCHEMA_RULES.maxTitleLength} characters`,
      }
    }
  }
  return undefined
}

function checkLanguageWords(value: unknown, at: string): Problem | undefined {
  if (!isObject(value)) {
    return { at, message: "must be an object with words per language" }
  }
  for (const [language, words] of Object.entries(value)) {
    const place = `${at}.${language}`
    if (!LANGUAGE.test(language)) {
      return { at: place, message: "unknown language code" }
    }
    if (!Array.isArray(words)) return { at: place, message: "must be a list" }
    if (words.length > SCHEMA_RULES.maxKeywordsPerLanguage) {
      return {
        at: place,
        message: `more than ${SCHEMA_RULES.maxKeywordsPerLanguage} words`,
      }
    }
    const wrong = words.findIndex(
      (word) =>
        typeof word !== "string" ||
        !hasLength(word, 1, SCHEMA_RULES.maxKeywordLength),
    )
    if (wrong >= 0) {
      return {
        at: `${place}[${wrong}]`,
        message: `must be a text of 1 to ${SCHEMA_RULES.maxKeywordLength} characters`,
      }
    }
  }
  return undefined
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Whether a text has `min` to `max` characters, counted as a JSON schema
 * validator counts them: a letter outside the basic plane (two UTF-16 code
 * units, such as an emoji) is one character.
 */
function hasLength(text: string, min: number, max: number): boolean {
  let length = 0
  for (const _ of text) {
    length++
    if (length > max) return false
  }
  return length >= min
}

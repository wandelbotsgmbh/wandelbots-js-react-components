/**
 * Search indexes that the JSON schema and `checkSearchIndex` must judge the
 * same way. Each entry case is one entry: valid, or left out. Each file case
 * is a whole file: wrong as a whole (no entries), or not.
 */

export interface EntryCase {
  name: string
  entry: unknown
  isValid: boolean
}

export interface FileCase {
  name: string
  data: unknown
  isWrongAsAWhole: boolean
}

let next = 0
/** A valid page entry with a unique id, changed by `fields` */
export function entry(fields: Record<string, unknown> = {}) {
  next++
  return {
    id: `entry-${next}`,
    kind: "page",
    title: { en: "Entry" },
    link: "",
    ...fields,
  }
}

/** A valid entry without the field */
function without(field: string) {
  const { [field]: _, ...rest }: Record<string, unknown> = entry()
  return rest
}

/** Keywords that a search entry needs, for the cases of its other rules */
const WIKI = { en: ["wiki"] }

export const ENTRY_CASES: EntryCase[] = [
  // Valid
  { name: "the smallest page", entry: entry(), isValid: true },
  {
    name: "an action with every field",
    entry: entry({
      kind: "action",
      for: "motion-group",
      title: { en: "Jog", de: "Verfahren", "de-CH": "Verfahren" },
      keywords: { en: ["jogging", "move"], de: ["joggen"] },
      link: "?motionGroup={motionGroup}&controller={controller}&cell={cell}",
      capability: "can_operate_controllers",
      icon: "OpeninNewFilled",
    }),
    isValid: true,
  },
  {
    name: "a search entry",
    entry: entry({
      kind: "search",
      keywords: { en: ["wiki"] },
      link: "search?q={query}",
    }),
    isValid: true,
  },
  {
    name: "a search entry with keywords only in German",
    entry: entry({
      kind: "search",
      keywords: { de: ["Wiki"] },
      link: "?q={query}",
    }),
    isValid: true,
  },
  {
    name: "a page for a cell with {cell}",
    entry: entry({ for: "cell", link: "cells/{cell}" }),
    isValid: true,
  },
  {
    name: "a page for a robot controller",
    entry: entry({ for: "controller", link: "robots/{controller}" }),
    isValid: true,
  },
  {
    name: "a page for a TCP with every placeholder but {query}",
    entry: entry({
      for: "tcp",
      link: "{cell}/{controller}/{motionGroup}/{tcp}",
    }),
    isValid: true,
  },
  {
    name: "{controller} in an entry for a motion group",
    entry: entry({ for: "motion-group", link: "r/{controller}" }),
    isValid: true,
  },
  {
    name: "the details page of each robot controller",
    entry: entry({
      kind: "details",
      for: "controller",
      link: "cells/{cell}/robots/{controller}",
    }),
    isValid: true,
  },
  {
    name: "the details page of each cell without a placeholder",
    entry: entry({ kind: "details", for: "cell" }),
    isValid: true,
  },
  {
    name: "a link with a hash, a query and ./",
    entry: entry({ link: "./a/b?c=d&e=f#g" }),
    isValid: true,
  },
  { name: "a link with one dot", entry: entry({ link: "." }), isValid: true },
  {
    name: "a link with a colon after a slash",
    entry: entry({ link: "a/b:c" }),
    isValid: true,
  },
  {
    name: "a link of 2000 characters",
    entry: entry({ link: "a".repeat(2000) }),
    isValid: true,
  },
  {
    name: "a title of 200 characters outside the basic plane",
    entry: entry({ title: { en: "😀".repeat(200) } }),
    isValid: true,
  },
  {
    name: "50 keywords of 100 characters",
    entry: entry({ keywords: { en: Array(50).fill("k".repeat(100)) } }),
    isValid: true,
  },
  {
    name: "keywords without English",
    entry: entry({ keywords: { de: ["Wort"] } }),
    isValid: true,
  },
  { name: "empty keywords", entry: entry({ keywords: {} }), isValid: true },
  {
    name: "a page with a language without a word",
    entry: entry({ keywords: { en: [] } }),
    isValid: true,
  },
  {
    name: "an id with dots, dashes and underscores",
    entry: entry({ id: "0a.b_c-d" }),
    isValid: true,
  },
  {
    name: "an id of 100 characters",
    entry: entry({ id: "i".repeat(100) }),
    isValid: true,
  },

  // Fields
  { name: "an entry without id", entry: without("id"), isValid: false },
  { name: "an entry without kind", entry: without("kind"), isValid: false },
  { name: "an entry without title", entry: without("title"), isValid: false },
  { name: "an entry without link", entry: without("link"), isValid: false },
  {
    name: "an unknown field",
    entry: entry({ description: "x" }),
    isValid: false,
  },
  { name: "an entry that is a text", entry: "page", isValid: false },
  { name: "an entry that is null", entry: null, isValid: false },
  { name: "an entry that is a list", entry: [], isValid: false },

  // id
  { name: "an id with capitals", entry: entry({ id: "Jog" }), isValid: false },
  {
    name: "an id with a dot first",
    entry: entry({ id: ".a" }),
    isValid: false,
  },
  {
    name: "an id of 101 characters",
    entry: entry({ id: "i".repeat(101) }),
    isValid: false,
  },
  { name: "an empty id", entry: entry({ id: "" }), isValid: false },
  { name: "an id that is a number", entry: entry({ id: 1 }), isValid: false },

  // kind and for
  { name: "an unknown kind", entry: entry({ kind: "link" }), isValid: false },
  { name: "an unknown for", entry: entry({ for: "robot" }), isValid: false },
  { name: "a for of null", entry: entry({ for: null }), isValid: false },

  // title
  {
    name: "a title without English",
    entry: entry({ title: { de: "Seite" } }),
    isValid: false,
  },
  {
    name: "an empty English title",
    entry: entry({ title: { en: "" } }),
    isValid: false,
  },
  {
    name: "a title of 201 characters",
    entry: entry({ title: { en: "😀".repeat(201) } }),
    isValid: false,
  },
  {
    name: "a title in a language with capitals",
    entry: entry({ title: { en: "a", DE: "b" } }),
    isValid: false,
  },
  {
    name: "a title in a region in small letters",
    entry: entry({ title: { en: "a", "de-ch": "b" } }),
    isValid: false,
  },
  {
    name: "a title in a language of three letters",
    entry: entry({ title: { en: "a", deu: "b" } }),
    isValid: false,
  },
  {
    name: "a title that is a number",
    entry: entry({ title: { en: 1 } }),
    isValid: false,
  },
  {
    name: "a title that is a text",
    entry: entry({ title: "Jog" }),
    isValid: false,
  },

  // keywords
  {
    name: "keywords as a list",
    entry: entry({ keywords: ["a"] }),
    isValid: false,
  },
  {
    name: "keywords of a language as a text",
    entry: entry({ keywords: { en: "a" } }),
    isValid: false,
  },
  {
    name: "51 keywords",
    entry: entry({ keywords: { en: Array(51).fill("k") } }),
    isValid: false,
  },
  {
    name: "an empty keyword",
    entry: entry({ keywords: { en: [""] } }),
    isValid: false,
  },
  {
    name: "a keyword of 101 characters",
    entry: entry({ keywords: { en: ["k".repeat(101)] } }),
    isValid: false,
  },
  {
    name: "keywords in an unknown language code",
    entry: entry({ keywords: { english: ["a"] } }),
    isValid: false,
  },

  // link
  {
    name: "a link with a scheme",
    entry: entry({ link: "https://x.org" }),
    isValid: false,
  },
  {
    name: "a javascript link",
    entry: entry({ link: "javascript:alert(1)" }),
    isValid: false,
  },
  {
    name: "a link like a drive",
    entry: entry({ link: "C:x" }),
    isValid: false,
  },
  {
    name: "a link with / first",
    entry: entry({ link: "/settings" }),
    isValid: false,
  },
  {
    name: "a link with // first",
    entry: entry({ link: "//host/x" }),
    isValid: false,
  },
  { name: "a link with ..", entry: entry({ link: "a/../b" }), isValid: false },
  { name: "a link of ..", entry: entry({ link: ".." }), isValid: false },
  {
    name: "a link with .. in a name",
    entry: entry({ link: "a..b" }),
    isValid: false,
  },
  {
    name: "a link with a space",
    entry: entry({ link: "a b" }),
    isValid: false,
  },
  {
    name: "a link with a space that does not break",
    entry: entry({ link: "a b" }),
    isValid: false,
  },
  {
    name: "a link with a new line",
    entry: entry({ link: "a\nb" }),
    isValid: false,
  },
  {
    name: "a link with a backslash",
    entry: entry({ link: "a\\b" }),
    isValid: false,
  },
  {
    name: "a link of 2001 characters",
    entry: entry({ link: "a".repeat(2001) }),
    isValid: false,
  },
  {
    name: "a link that is a number",
    entry: entry({ link: 1 }),
    isValid: false,
  },

  // capability and icon
  {
    name: "a capability with capitals",
    entry: entry({ capability: "Can_operate" }),
    isValid: false,
  },
  {
    name: "a capability with a dash",
    entry: entry({ capability: "can-operate" }),
    isValid: false,
  },
  {
    name: "an empty capability",
    entry: entry({ capability: "" }),
    isValid: false,
  },
  {
    name: "an icon with a dash",
    entry: entry({ icon: "Open-in" }),
    isValid: false,
  },
  { name: "an empty icon", entry: entry({ icon: "" }), isValid: false },

  // kind, for and the placeholders
  {
    name: "a search entry without {query}",
    entry: entry({ kind: "search", keywords: WIKI, link: "search" }),
    isValid: false,
  },
  {
    name: "a search entry with for",
    entry: entry({
      kind: "search",
      for: "cell",
      keywords: WIKI,
      link: "?q={query}",
    }),
    isValid: false,
  },
  {
    name: "a page with {query}",
    entry: entry({ link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "an action with {query}",
    entry: entry({ kind: "action", link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "{tcp} without for",
    entry: entry({ link: "{tcp}" }),
    isValid: false,
  },
  {
    name: "{tcp} in an entry for a motion group",
    entry: entry({ for: "motion-group", link: "{tcp}" }),
    isValid: false,
  },
  {
    name: "{motionGroup} in an entry for a robot controller",
    entry: entry({ for: "controller", link: "{motionGroup}" }),
    isValid: false,
  },
  {
    name: "{controller} in an entry for a cell",
    entry: entry({ for: "cell", link: "{controller}" }),
    isValid: false,
  },
  {
    name: "{controller} without for",
    entry: entry({ link: "{controller}" }),
    isValid: false,
  },
  {
    name: "{controller} in a search entry",
    entry: entry({
      kind: "search",
      keywords: WIKI,
      link: "{controller}?q={query}",
    }),
    isValid: false,
  },
  {
    name: "a details entry without for",
    entry: entry({ kind: "details" }),
    isValid: false,
  },
  {
    name: "a details entry without for, with {cell}",
    entry: entry({ kind: "details", link: "cells/{cell}" }),
    isValid: false,
  },
  {
    name: "a details entry with a for of null",
    entry: entry({ kind: "details", for: null }),
    isValid: false,
  },
  {
    name: "a details entry with {query}",
    entry: entry({ kind: "details", for: "cell", link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "{tcp} in a details entry for a motion group",
    entry: entry({ kind: "details", for: "motion-group", link: "{tcp}" }),
    isValid: false,
  },

  // A search entry shows only by its keywords (2026-12-02)
  {
    name: "a search entry without keywords",
    entry: entry({ kind: "search", link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "a search entry with empty keywords",
    entry: entry({ kind: "search", keywords: {}, link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "a search entry without a word",
    entry: entry({ kind: "search", keywords: { en: [] }, link: "?q={query}" }),
    isValid: false,
  },
  {
    name: "a search entry with a language without a word",
    entry: entry({
      kind: "search",
      keywords: { en: ["wiki"], de: [] },
      link: "?q={query}",
    }),
    isValid: false,
  },
]

/** A file of 500 or 501 valid entries */
function manyEntries(count: number) {
  return Array.from({ length: count }, (_, index) =>
    entry({ id: `many-${count}-${index}` }),
  )
}

export const FILE_CASES: FileCase[] = [
  {
    name: "a file without entries",
    data: { version: 1, entries: [] },
    isWrongAsAWhole: false,
  },
  {
    name: "a file with $schema",
    data: {
      $schema: "https://example.org/search-index.v1.schema.json",
      version: 1,
      entries: [entry()],
    },
    isWrongAsAWhole: false,
  },
  {
    name: "a file of 500 entries",
    data: { version: 1, entries: manyEntries(500) },
    isWrongAsAWhole: false,
  },
  {
    name: "a file with a wrong entry between two correct ones",
    data: {
      version: 1,
      entries: [entry(), entry({ link: "/abs" }), entry()],
    },
    isWrongAsAWhole: false,
  },
  {
    name: "a file of 501 entries",
    data: { version: 1, entries: manyEntries(501) },
    isWrongAsAWhole: true,
  },
  { name: "a list", data: [], isWrongAsAWhole: true },
  { name: "a text", data: "search index", isWrongAsAWhole: true },
  { name: "a number", data: 1, isWrongAsAWhole: true },
  { name: "null", data: null, isWrongAsAWhole: true },
  {
    name: "a file without version",
    data: { entries: [entry()] },
    isWrongAsAWhole: true,
  },
  {
    name: "a file of version 2",
    data: { version: 2, entries: [entry()] },
    isWrongAsAWhole: true,
  },
  {
    name: "a version as a text",
    data: { version: "1", entries: [entry()] },
    isWrongAsAWhole: true,
  },
  {
    name: "a file without entries field",
    data: { version: 1 },
    isWrongAsAWhole: true,
  },
  {
    name: "entries as an object",
    data: { version: 1, entries: { jog: entry() } },
    isWrongAsAWhole: true,
  },
  {
    name: "an unknown field in the file",
    data: { version: 1, entries: [entry()], app: "robot-pad" },
    isWrongAsAWhole: true,
  },
  {
    name: "$schema as a number",
    data: { $schema: 1, version: 1, entries: [entry()] },
    isWrongAsAWhole: true,
  },
  {
    name: "a wrong version and a wrong entry",
    data: { version: 3, entries: [entry({ id: "X" })] },
    isWrongAsAWhole: true,
  },
]

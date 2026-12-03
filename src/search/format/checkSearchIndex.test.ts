import Ajv2020 from "ajv/dist/2020"
import { describe, expect, it } from "vitest"
import schema from "../search-index.v1.schema.json"
import { checkSearchIndex, SCHEMA_RULES } from "./checkSearchIndex"
import type { SearchIndex, SearchIndexEntry } from "./searchIndex"
import {
  ENTRY_CASES,
  entry,
  FILE_CASES,
} from "../__fixtures__/searchIndexFixtures"

// The schema checks keywords such as `properties` in `if` without
// `type: "object"`: valid JSON Schema, which the strict types of ajv only log.
const validate = new Ajv2020({ allErrors: true, strictTypes: false }).compile(
  schema,
)

interface Judgment {
  isWrongAsAWhole: boolean
  /** The indexes of the entries that are left out */
  wrongEntries: number[]
}

/** How the JSON schema judges a file: an error outside an entry makes all of it wrong */
function bySchema(data: unknown): Judgment {
  validate(data)
  const errors = validate.errors ?? []
  const entryOf = (path: string) => /^\/entries\/(\d+)(\/|$)/.exec(path)?.[1]
  if (errors.some(({ instancePath }) => entryOf(instancePath) === undefined)) {
    return { isWrongAsAWhole: true, wrongEntries: [] }
  }
  const wrong = new Set(
    errors.map(({ instancePath }) => Number(entryOf(instancePath))),
  )
  return {
    isWrongAsAWhole: false,
    wrongEntries: [...wrong].sort((a, b) => a - b),
  }
}

function byCheck(data: unknown): Judgment {
  const { problems } = checkSearchIndex(data)
  return {
    isWrongAsAWhole: problems.some(({ entry }) => entry === undefined),
    wrongEntries: problems.flatMap(({ entry }) =>
      entry === undefined ? [] : [entry],
    ),
  }
}

const file = (...entries: unknown[]) => ({ version: 1, entries })

describe("checkSearchIndex: the same rules as the JSON schema", () => {
  it("has the limits and the patterns of the schema", () => {
    const { entry: entrySchema, languageText, languageWords } = schema.$defs
    const textSchema = Object.values(languageText.patternProperties)[0]
    const wordsSchema = Object.values(languageWords.patternProperties)[0]

    expect(schema.properties.entries.maxItems).toBe(SCHEMA_RULES.maxEntries)
    expect(entrySchema.properties.id.pattern).toBe(SCHEMA_RULES.idPattern)
    expect(Object.keys(languageText.patternProperties)).toEqual([
      SCHEMA_RULES.languagePattern,
    ])
    expect(Object.keys(languageWords.patternProperties)).toEqual([
      SCHEMA_RULES.languagePattern,
    ])
    expect(textSchema?.maxLength).toBe(SCHEMA_RULES.maxTitleLength)
    expect(wordsSchema?.maxItems).toBe(SCHEMA_RULES.maxKeywordsPerLanguage)
    expect(wordsSchema?.items.maxLength).toBe(SCHEMA_RULES.maxKeywordLength)
    expect(entrySchema.properties.link.maxLength).toBe(
      SCHEMA_RULES.maxLinkLength,
    )
    expect(entrySchema.properties.link.pattern).toBe(SCHEMA_RULES.linkPattern)
    expect(entrySchema.properties.capability.pattern).toBe(
      SCHEMA_RULES.capabilityPattern,
    )
    expect(entrySchema.properties.icon.pattern).toBe(SCHEMA_RULES.iconPattern)
    expect(entrySchema.properties.kind.enum).toEqual([
      "page",
      "details",
      "action",
      "search",
    ])
    expect(entrySchema.properties.for.enum).toEqual([
      "cell",
      "controller",
      "motion-group",
      "tcp",
    ])
  })

  it.each(ENTRY_CASES)("judges $name as the schema does", ({
    entry,
    isValid,
  }) => {
    const data = file(entry)
    const expected = {
      isWrongAsAWhole: false,
      wrongEntries: isValid ? [] : [0],
    }

    expect(bySchema(data)).toEqual(expected)
    expect(byCheck(data)).toEqual(expected)
  })

  it("leaves out the same entries as the schema in one file of all cases", () => {
    const data = file(...ENTRY_CASES.map(({ entry }) => entry))
    const { entries, problems } = checkSearchIndex(data)

    expect(byCheck(data)).toEqual(bySchema(data))
    expect(entries).toEqual(
      ENTRY_CASES.filter(({ isValid }) => isValid).map(({ entry }) => entry),
    )
    // One problem for each wrong entry
    expect(problems).toHaveLength(
      ENTRY_CASES.filter(({ isValid }) => !isValid).length,
    )
  })

  it.each(FILE_CASES)("judges $name as the schema does", ({
    data,
    isWrongAsAWhole,
  }) => {
    expect(bySchema(data).isWrongAsAWhole).toBe(isWrongAsAWhole)
    expect(byCheck(data)).toEqual(bySchema(data))
  })

  it("gives no entries and one problem for a file that is wrong as a whole", () => {
    expect(checkSearchIndex({ version: 2, entries: [entry()] })).toEqual({
      entries: [],
      problems: [{ at: "version", message: "must be 1" }],
    })
  })

  it("takes the examples of the schema", () => {
    for (const example of schema.examples) {
      expect(bySchema(example)).toEqual({
        isWrongAsAWhole: false,
        wrongEntries: [],
      })
      expect(checkSearchIndex(example)).toEqual({
        entries: example.entries,
        problems: [],
      })
    }
  })

  it("names the place of a problem", () => {
    const { problems } = checkSearchIndex(
      file(
        entry(),
        entry({ link: "/settings" }),
        entry({ title: { en: "a", de: "" } }),
      ),
    )

    expect(problems.map(({ at, entry }) => ({ at, entry }))).toEqual([
      { at: "entries[1].link", entry: 1 },
      { at: "entries[2].title.de", entry: 2 },
    ])
  })

  it("says what a search entry lacks without a keyword", () => {
    const search = { kind: "search", link: "?q={query}" }
    const { problems } = checkSearchIndex(
      file(
        entry(search),
        entry({ ...search, keywords: { en: ["wiki"], de: [] } }),
        // The other kinds can do without keywords
        entry({ kind: "action", keywords: { en: [] } }),
      ),
    )

    expect(problems).toEqual([
      {
        at: "entries[0].keywords",
        entry: 0,
        message:
          "a search entry needs keywords with at least one word: it shows only by its keywords",
      },
      {
        at: "entries[1].keywords.de",
        entry: 1,
        message: "a search entry needs at least one word in each language",
      },
    ])
  })
})

describe("checkSearchIndex: the rules that the schema only describes", () => {
  it("leaves out a later entry with the id of an earlier one, with one problem", () => {
    const first = entry({ id: "jog", title: { en: "Jog" } })
    const second = entry({ id: "jog", title: { en: "Jog again" } })
    const third = entry({ id: "jog", title: { en: "Jog once more" } })
    const data = file(first, second, entry({ id: "home" }), third)

    // A JSON schema cannot check it
    expect(bySchema(data)).toEqual({ isWrongAsAWhole: false, wrongEntries: [] })
    const { entries, problems } = checkSearchIndex(data)
    expect(entries.map(({ title }) => title.en)).toEqual(["Jog", "Entry"])
    expect(problems).toEqual([
      {
        at: "entries[1].id",
        entry: 1,
        message: "an earlier entry has the same id",
      },
      {
        at: "entries[3].id",
        entry: 3,
        message: "an earlier entry has the same id",
      },
    ])
  })

  it("keeps an entry whose id only a wrong entry before it had", () => {
    const data = file(
      entry({ id: "jog", link: "/wrong" }),
      entry({ id: "jog", title: { en: "Jog" } }),
    )

    expect(checkSearchIndex(data).entries.map(({ title }) => title.en)).toEqual(
      ["Jog"],
    )
  })

  it("leaves out {cell} without a for in the file of a system app", () => {
    const withoutFor = entry({ link: "cells/{cell}" })
    const withFor = entry({
      for: "controller",
      link: "cells/{cell}/{controller}",
    })
    const data = file(withoutFor, withFor)

    expect(checkSearchIndex(data, { scope: "cell" }).entries).toEqual([
      withoutFor,
      withFor,
    ])
    expect(checkSearchIndex(data, { scope: "system" })).toEqual({
      entries: [withFor],
      problems: [
        {
          at: "entries[0].link",
          entry: 0,
          message: "in a system app, {cell} needs a for",
        },
      ],
    })
  })
})

describe("the types of the format", () => {
  it("take the example files of the plan", () => {
    const robotPad: SearchIndex = {
      version: 1,
      entries: [
        {
          id: "jog",
          kind: "action",
          for: "motion-group",
          title: { en: "Jog", de: "Verfahren" },
          keywords: { en: ["jogging", "move"], de: ["joggen", "bewegen"] },
          link: "?motionGroup={motionGroup}",
          capability: "can_operate_controllers",
        },
      ],
    }

    expect(checkSearchIndex(robotPad).problems).toEqual([])
  })

  it("take a details page and a page for each thing", () => {
    const settings: SearchIndex = {
      version: 1,
      entries: [
        {
          id: "controller",
          kind: "details",
          for: "controller",
          title: { en: "Robot controller" },
          link: "cells/{cell}/robots/{controller}",
        },
        {
          id: "backup",
          kind: "page",
          for: "cell",
          title: { en: "Configuration backup" },
          link: "cells/{cell}/settings#backup",
        },
      ],
    }

    expect(checkSearchIndex(settings, { scope: "system" }).problems).toEqual([])
  })

  it("refuse what the schema refuses, where a type can say it", () => {
    const search = {
      id: "s",
      kind: "search",
      keywords: { en: ["s"] },
      link: "?q={query}",
    } as const
    const page = { id: "p", kind: "page", link: "" } as const
    const details = { id: "d", kind: "details", link: "" } as const
    // @ts-expect-error A search entry has no for
    const withFor: SearchIndexEntry = {
      ...search,
      title: { en: "S" },
      for: "cell",
    }
    // @ts-expect-error A search entry needs keywords
    const searchWithoutKeywords: SearchIndexEntry = {
      id: "s",
      kind: "search",
      title: { en: "S" },
      link: "?q={query}",
    }
    // @ts-expect-error A details entry needs a for
    const detailsWithoutFor: SearchIndexEntry = {
      ...details,
      title: { en: "D" },
    }
    // @ts-expect-error The English title is required
    const withoutEnglish: SearchIndexEntry = { ...page, title: { de: "Seite" } }
    // @ts-expect-error The version is 1
    const version2: SearchIndex = { version: 2, entries: [] }

    expect(byCheck(file(withFor))).toEqual({
      isWrongAsAWhole: false,
      wrongEntries: [0],
    })
    expect(byCheck(file(searchWithoutKeywords))).toEqual({
      isWrongAsAWhole: false,
      wrongEntries: [0],
    })
    expect(checkSearchIndex(file(detailsWithoutFor)).problems).toEqual([
      {
        at: "entries[0].for",
        entry: 0,
        message: "a details entry needs a for",
      },
    ])
    expect(byCheck(file(withoutEnglish))).toEqual({
      isWrongAsAWhole: false,
      wrongEntries: [0],
    })
    expect(byCheck(version2)).toEqual({
      isWrongAsAWhole: true,
      wrongEntries: [],
    })
  })
})

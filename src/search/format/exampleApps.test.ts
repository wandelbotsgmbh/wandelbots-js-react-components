import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import Ajv2020 from "ajv/dist/2020"
import { describe, expect, it } from "vitest"
import robotWikiFile from "../__fixtures__/robot-wiki.search-index.json"
import schema from "../search-index.v1.schema.json"
import { checkSearchIndex } from "./checkSearchIndex"

const validate = new Ajv2020({ allErrors: true, strictTypes: false }).compile(
  schema,
)

describe("the search indexes of the example apps", () => {
  it("the robot wiki: a page and a search entry, in the format", () => {
    // The robot wiki is installed in a cell
    const { entries, problems } = checkSearchIndex(robotWikiFile, {
      scope: "cell",
    })
    expect(problems).toEqual([])
    expect(entries.map(({ id, kind }) => [id, kind])).toEqual([
      ["home", "page"],
      ["search", "search"],
    ])

    expect(validate(robotWikiFile)).toBe(true)
    expect(validate.errors ?? []).toEqual([])
  })

  it("the playground: its pages and the details page of each motion group, in the format", () => {
    const file: unknown = JSON.parse(
      readFileSync(
        resolve(
          import.meta.dirname,
          "../../../playground/public/search-index.json",
        ),
        "utf8",
      ),
    )

    // The playground is an app of its cell (playground/src/pages/SearchPage.tsx)
    const { entries, problems } = checkSearchIndex(file, { scope: "cell" })
    expect(problems).toEqual([])
    expect(entries.map(({ id, kind }) => [id, kind])).toEqual([
      ["jogging", "page"],
      ["joint-limits", "page"],
      ["safety", "page"],
      ["building-blocks", "page"],
      ["models", "page"],
      ["motion-group", "details"],
    ])

    expect(validate(file)).toBe(true)
    expect(validate.errors ?? []).toEqual([])
  })
})

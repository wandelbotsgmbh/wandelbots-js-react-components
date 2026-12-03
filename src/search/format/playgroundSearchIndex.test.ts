import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import Ajv2020 from "ajv/dist/2020"
import { describe, expect, it } from "vitest"
import schema from "../search-index.v1.schema.json"
import { checkSearchIndex } from "./checkSearchIndex"

const validate = new Ajv2020({ allErrors: true, strictTypes: false }).compile(
  schema,
)

describe("the search index of the playground", () => {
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

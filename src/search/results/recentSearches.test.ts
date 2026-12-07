import { describe, expect, it } from "vitest"
import {
  addRecentSearch,
  type RecentSearchesStorage,
  readRecentSearches,
} from "./recentSearches"

function memoryStorage(values: Record<string, string> = {}) {
  const stored = new Map(Object.entries(values))
  const storage: RecentSearchesStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => {
      stored.set(key, value)
    },
  }
  return { storage, stored }
}

const failing: RecentSearchesStorage = {
  getItem: () => {
    throw new Error("The storage is not there")
  },
  setItem: () => {
    throw new Error("The storage is full")
  },
}

describe("recent searches", () => {
  it("adds a search as the first one, and keeps five", () => {
    const { storage, stored } = memoryStorage()

    for (const query of ["a", "b", "c", "d", "e", "f"]) {
      addRecentSearch(storage, query)
    }

    expect(readRecentSearches(storage)).toEqual(["f", "e", "d", "c", "b"])
    expect(stored.get("nova-recent-searches")).toBe('["f","e","d","c","b"]')
  })

  it("keeps a search once, in any case, as last written", () => {
    const { storage } = memoryStorage()

    addRecentSearch(storage, "Gripper")
    addRecentSearch(storage, "backup")

    expect(addRecentSearch(storage, "  gripper ")).toEqual([
      "gripper",
      "backup",
    ])
  })

  it("adds no empty search", () => {
    const { storage } = memoryStorage({ "nova-recent-searches": '["backup"]' })

    expect(addRecentSearch(storage, "   ")).toEqual(["backup"])
  })

  it("reads only texts, and nothing from a wrong value", () => {
    expect(
      readRecentSearches(
        memoryStorage({ "nova-recent-searches": '["a", 1, null, "b"]' })
          .storage,
      ),
    ).toEqual(["a", "b"])
    expect(
      readRecentSearches(
        memoryStorage({ "nova-recent-searches": '{"a":1}' }).storage,
      ),
    ).toEqual([])
  })

  it("takes another key and another number", () => {
    const { storage, stored } = memoryStorage({
      "nova-settings-recent-searches": '["robots"]',
    })
    const options = { key: "nova-settings-recent-searches", max: 2 }

    expect(addRecentSearch(storage, "tcp", options)).toEqual(["tcp", "robots"])
    expect(addRecentSearch(storage, "jog", options)).toEqual(["jog", "tcp"])
    expect(stored.has("nova-recent-searches")).toBe(false)
  })

  it("warns, and keeps working, when the storage fails", () => {
    const warnings: string[] = []
    const warn = (message: string) => {
      warnings.push(message)
    }

    expect(readRecentSearches(failing, { warn })).toEqual([])
    expect(addRecentSearch(failing, "jog", { warn })).toEqual(["jog"])
    expect(warnings).toEqual([
      "Failed to read the recent searches:",
      "Failed to read the recent searches:",
      "Failed to save the recent searches:",
    ])
  })
})

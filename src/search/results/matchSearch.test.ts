import { matchSearch, type SearchTerm } from "./matchSearch"
import { describe, expect, it } from "vitest"

/** An item with only a title, as most tests need. */
function titled(title: string, terms: SearchTerm[] = [], path: string[] = []) {
  return { title, terms, path }
}

const scoreOf = (
  query: string,
  item: { title: string; terms: SearchTerm[]; path: string[] },
) => matchSearch(query, item)?.score ?? null

describe("matchSearch: where a word is found", () => {
  it("scores the title by where the word is in it", () => {
    expect(scoreOf("robots", titled("Robots"))).toBe(100)
    expect(scoreOf("upd", titled("Update to NOVA OS 26.9.0"))).toBe(90)
    expect(scoreOf("update", titled("NOVA OS version and update"))).toBe(75)
    expect(scoreOf("pdat", titled("NOVA OS version and update"))).toBe(60)
  })

  it("needs two letters for a part of the title", () => {
    expect(scoreOf("p", titled("Update"))).toBeNull()
    expect(scoreOf("pd", titled("Update"))).toBe(60)
  })

  it("scores the terms lower than the title", () => {
    expect(scoreOf("logs", titled("Diagnosis package", ["logs"]))).toBe(65)
    expect(scoreOf("log", titled("Diagnosis package", ["logs"]))).toBe(55)
    expect(scoreOf("report", titled("Diagnosis package", ["bug report"]))).toBe(
      50,
    )
    expect(scoreOf("ogs", titled("Diagnosis package", ["logs"]))).toBe(35)
  })

  it("needs three letters for a part of a term", () => {
    expect(scoreOf("og", titled("Diagnosis package", ["logs"]))).toBeNull()
  })

  it("takes the best place for each word", () => {
    expect(scoreOf("update", titled("Update", ["update now"]))).toBe(100)
  })

  it("averages over the words of the search", () => {
    // 90 for the start of the title, 75 for the start of a word of it
    expect(scoreOf("nova update", titled("NOVA OS version and update"))).toBe(
      82.5,
    )
    // 90 for the start of the title, 65 for a term
    expect(
      scoreOf("diagnosis logs", titled("Diagnosis package", ["logs"])),
    ).toBe(77.5)
  })
})

describe("matchSearch: rules", () => {
  it("finds nothing unless every word of the search matches", () => {
    expect(scoreOf("backup xyz", titled("Configuration backup"))).toBeNull()
  })

  it("ignores upper and lower case and accents", () => {
    expect(scoreOf("staubli", titled("Stäubli"))).toBe(100)
    expect(scoreOf("STAUBLI", titled("Stäubli"))).toBe(100)
    expect(scoreOf("Stäubli", titled("Staubli"))).toBe(100)
    // The same letter written as a base letter and a combining mark
    expect(scoreOf("staubli", titled("Stäubli"))).toBe(100)
  })

  it("splits words at spaces, _, -, @ and /, but not at dots", () => {
    expect(scoreOf("irb", titled("abb-irb1200"))).toBe(75)
    expect(scoreOf("gripper", titled("tcp_gripper"))).toBe(75)
    expect(scoreOf("robot", titled("admin@robot"))).toBe(75)
    expect(scoreOf("wobj0", titled("0/USER/BASE/wobj0"))).toBe(75)
    expect(scoreOf("tcp-gripper", titled("TCP gripper"))).toBe(82.5)
    // One word: the start of the term
    expect(
      scoreOf(
        "192.168",
        titled("abb", [{ label: "IP", value: "192.168.1.20" }]),
      ),
    ).toBe(55)
  })

  it("does not find an item by its path alone", () => {
    expect(
      scoreOf(
        "welding",
        titled("Configuration backup", [], ["welding", "Cell settings"]),
      ),
    ).toBeNull()
  })

  it("narrows a search by the path", () => {
    // 75 for the title, 15 for the path
    expect(
      scoreOf(
        "backup welding",
        titled("Configuration backup", [], ["welding", "Cell settings"]),
      ),
    ).toBe(45)
    expect(
      scoreOf(
        "backup welding",
        titled("Configuration backup", [], ["cell", "Cell settings"]),
      ),
    ).toBeNull()
  })
})

describe("matchSearch: one typo", () => {
  it("allows one typo in a word of 4 or more letters", () => {
    // Two letters swapped, one wrong, one missing, one too many
    expect(scoreOf("upadte", titled("NOVA OS version and update"))).toBe(25)
    expect(scoreOf("updste", titled("NOVA OS version and update"))).toBe(25)
    expect(scoreOf("updte", titled("NOVA OS version and update"))).toBe(25)
    expect(scoreOf("uppdate", titled("NOVA OS version and update"))).toBe(25)
    expect(scoreOf("lgos", titled("Diagnosis package", ["logs"]))).toBe(25)
  })

  it("allows it while the word is typed", () => {
    // Two letters swapped, one missing
    expect(scoreOf("diagnso", titled("Diagnosis package"))).toBe(25)
    expect(scoreOf("upadt", titled("NOVA OS version and update"))).toBe(25)
    expect(scoreOf("rbot", titled("Robots"))).toBe(25)
  })

  // Without a letter, almost every word of four letters is the start of some
  // other word: "logs" without its "g" is the start of "löschen".
  it("does not allow a letter too many at the start of a longer word", () => {
    expect(scoreOf("logs", titled("Delete cell", ["löschen"]))).toBeNull()
  })

  it("allows no typo in a shorter word", () => {
    expect(scoreOf("lgs", titled("Diagnosis package", ["logs"]))).toBeNull()
  })

  it("allows no second typo", () => {
    expect(scoreOf("uqdatx", titled("NOVA OS version and update"))).toBeNull()
  })

  it("allows no typo in numbers", () => {
    const robot = titled("abb-irb1200", [
      { label: "IP address", value: "192.168.1.20" },
    ])

    expect(scoreOf("192.168.1.3", robot)).toBeNull()
    expect(scoreOf("192.168.1.2", robot)).toBe(55)
  })
})

describe("matchSearch: what the row marks", () => {
  const rangesOf = (query: string, title: string, terms: SearchTerm[] = []) =>
    matchSearch(query, titled(title, terms))?.titleRanges

  it("marks where each word is in the title", () => {
    expect(rangesOf("update", "NOVA OS version and update")).toEqual([[20, 26]])
    expect(rangesOf("upd", "Update to NOVA OS 26.9.0")).toEqual([[0, 3]])
    expect(rangesOf("cell", "Cells overview")).toEqual([[0, 4]])
    expect(rangesOf("nova update", "NOVA OS version and update")).toEqual([
      [0, 4],
      [20, 26],
    ])
  })

  it("marks the letters of the title as written, with their accents", () => {
    expect(rangesOf("staub", "Stäubli")).toEqual([[0, 5]])
    expect(rangesOf("staub", "Stäubli")).toEqual([[0, 6]])
  })

  it("marks the whole word that has the typo", () => {
    expect(rangesOf("upadte", "NOVA OS version and update")).toEqual([[20, 26]])
  })

  it("marks nothing for a word found in a term", () => {
    expect(rangesOf("logs", "Diagnosis package", ["logs"])).toEqual([])
  })

  it("merges marks that overlap", () => {
    expect(rangesOf("update upd", "Update to NOVA OS")).toEqual([[0, 6]])
  })

  it("names the labelled term that was found, for the row to show it", () => {
    const ip = { label: "IP address", value: "192.168.1.20" }

    expect(
      matchSearch("192.168", titled("abb-irb1200", [ip]))?.matchedTerm,
    ).toEqual(ip)
    expect(
      matchSearch("logs", titled("Diagnosis package", ["logs"]))?.matchedTerm,
    ).toBeUndefined()
    // The row shows the title already
    expect(
      matchSearch(
        "abb",
        titled("abb-irb1200", [{ label: "Name", value: "abb" }]),
      )?.matchedTerm,
    ).toBeUndefined()
  })
})

describe("matchSearch: an empty search", () => {
  it("finds nothing", () => {
    expect(matchSearch("", titled("Robots"))).toBeNull()
    expect(matchSearch("  - ", titled("Robots"))).toBeNull()
  })
})

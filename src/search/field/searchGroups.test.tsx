import { render } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"
import { DEFAULT_SEARCH_GROUPS, ENTRY_ICONS } from "../index"
import {
  groupDefinition,
  groupLabel,
  rowIcon,
  rowIconTone,
} from "./searchGroups"
import type { NovaSearchItem } from "./searchItemTypes"

const ITEM: NovaSearchItem = {
  key: "robot-wiki/home",
  group: "pages",
  title: "Robot wiki",
  path: [],
  terms: [],
  href: "/cell/robot-wiki/",
}

/** The path of the icon, to compare two icons */
function drawn(icon: ReactNode) {
  const { container, unmount } = render(<div>{icon}</div>)
  const path = container.querySelector("path")?.getAttribute("d")
  unmount()
  return path
}

describe("the icons and the groups", () => {
  it("show the icon that an entry names", () => {
    const pages = groupDefinition([], "pages")
    const AutoStories = ENTRY_ICONS.AutoStories
    expect(AutoStories).toBeDefined()
    expect(drawn(rowIcon({ ...ITEM, icon: "AutoStories" }, pages))).toBe(
      drawn(AutoStories ? <AutoStories /> : null),
    )
  })

  it("show the icon of the kind for a name that is not in the list, also for a name of every object", () => {
    const tcps = groupDefinition([], "tcps")
    const kindIcon = drawn(tcps?.icon)
    expect(kindIcon).toBeDefined()
    for (const icon of ["NoSuchIcon", "constructor", "toString", undefined]) {
      expect(drawn(rowIcon({ ...ITEM, group: "tcps", icon }, tcps))).toBe(
        kindIcon,
      )
    }
  })

  it("show the React icon of an item of the app before every other icon", () => {
    const icon = <svg data-own />
    expect(
      rowIcon({ ...ITEM, icon: "AutoStories", ui: { icon } }, undefined),
    ).toBe(icon)
  })

  it("take what the group of a core kind leaves out from the package", () => {
    const actions = groupDefinition(
      [{ id: "actions", label: "Things to do" }],
      DEFAULT_SEARCH_GROUPS[1]?.id ?? "",
    )
    expect(actions?.label).toBe("Things to do")
    expect(actions?.iconTone).toBe("primary")
    expect(drawn(actions?.icon)).toBe(drawn(DEFAULT_SEARCH_GROUPS[1]?.icon))
    expect(rowIconTone(ITEM, actions)).toBe("primary")
    expect(rowIconTone({ ...ITEM, ui: { iconTone: "error" } }, actions)).toBe(
      "error",
    )
  })

  it("name the groups in the language of the page", () => {
    expect(
      groupLabel(groupDefinition([], "controllers"), "controllers", "en"),
    ).toBe("Robot controllers")
    expect(
      groupLabel(groupDefinition([], "controllers"), "controllers", "de-CH"),
    ).toBe("Roboter")
    const poses = { id: "poses", label: { en: "Poses", de: "Posen" } }
    expect(groupLabel(poses, "poses", "de")).toBe("Posen")
    expect(groupLabel(undefined, "constructor", "en")).toBe("constructor")
  })
})

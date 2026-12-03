import { act, render, screen, waitFor, within } from "@testing-library/react"
import Dialog from "@mui/material/Dialog"
import TextField from "@mui/material/TextField"
import userEvent from "@testing-library/user-event"
import { createRef, type ReactNode } from "react"
import { I18nextProvider } from "react-i18next"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"
import {
  APP_DEFAULT_NAMESPACES,
  APP_TEXT,
  AppText,
  createAppI18n,
} from "../__fixtures__/appI18n"
import {
  appsFor,
  FILES,
  fakeFetch,
  NO_AUTH,
  pendingFetch,
  SETTINGS_FILE,
  THINGS,
} from "../__fixtures__/searchFixtures"
import {
  DEFAULT_SEARCH_GROUPS,
  i18n,
  type LocalSearchItems,
  NovaSearchField,
  type NovaSearchFieldHandle,
  type NovaSearchFieldProps,
  type NovaSearchItem,
} from "../index"
import { browserNavigation } from "../openLink"

// The recent searches of one test are not those of the next one
afterEach(() => {
  localStorage.clear()
})

/** The texts of the library in German, until the end of the test */
async function inGerman() {
  await i18n.changeLanguage("de")
  onTestFinished(async () => {
    await i18n.changeLanguage("en")
  })
}

function renderField(props: Partial<NovaSearchFieldProps> = {}) {
  // The fetch of the test, unless the test gives its own
  const fetch = fakeFetch()
  const user = userEvent.setup()
  render(
    <NovaSearchField
      apps={appsFor()}
      session={NO_AUTH}
      things={THINGS}
      fetch={fetch}
      {...props}
    />,
  )
  const field = screen.getByRole<HTMLInputElement>("combobox")
  return { user, fetch, field }
}

/** What each row shows */
function rows(part: "title" | "path" | "app" = "title") {
  return screen
    .queryAllByRole("option")
    .map((option) => option.querySelector(`[data-${part}]`)?.textContent)
}

/** The drawing of an icon, to compare two icons */
function drawn(icon: ReactNode) {
  const { container, unmount } = render(<div>{icon}</div>)
  const path = container.querySelector("path")?.getAttribute("d")
  unmount()
  return path
}

/** The drawing of the icon of each row */
function rowIcons() {
  return screen
    .queryAllByRole("option")
    .map((option) => option.querySelector("path")?.getAttribute("d"))
}

/** The drawing of the icon of a group of the package */
function groupIcon(id: string) {
  return drawn(DEFAULT_SEARCH_GROUPS.find((group) => group.id === id)?.icon)
}

function selectedRow() {
  return screen
    .getAllByRole("option")
    .findIndex((option) => option.getAttribute("aria-selected") === "true")
}

function watchNavigation() {
  return {
    assign: vi.spyOn(browserNavigation, "assign").mockImplementation(() => {}),
    openTab: vi
      .spyOn(browserNavigation, "openTab")
      .mockImplementation(() => {}),
  }
}

describe("NovaSearchField", () => {
  it("reads the search indexes only when the search opens, once per page load", async () => {
    const { user, fetch, field } = renderField()
    expect(fetch).not.toHaveBeenCalled()

    await user.click(field)
    // Settings and App Store; Robot Pad, Signals and the robot wiki in
    // "cell"; Robot Pad and Signals in "welding"
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(7))
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(
      expect.arrayContaining(Object.keys(FILES)),
    )

    await user.keyboard("{Escape}")
    expect(field.getAttribute("aria-expanded")).toBe("false")
    await user.keyboard("{ArrowDown}")
    expect(field.getAttribute("aria-expanded")).toBe("true")
    expect(fetch).toHaveBeenCalledTimes(7)
  })

  it("shows the results of other apps with the name of their app", async () => {
    const { user, field } = renderField({ currentApp: "settings" })
    await user.type(field, "jog")

    await waitFor(() => expect(rows()).toEqual(["Jog", "Jog", "Jog"]))
    expect(rows("path")).toEqual([
      "cell › 0@ur10e",
      "cell › 0@kuka",
      "welding › 0@abb",
    ])
    expect(rows("app")).toEqual(["Robot Pad", "Robot Pad", "Robot Pad"])
    const actions = screen.getByRole("group", { name: "Actions" })
    expect(within(actions).getAllByRole("option")).toHaveLength(3)
  })

  it("puts the results of the current app first, without its name", async () => {
    const { user, field } = renderField({ currentApp: "welding/robot-pad" })
    await user.type(field, "jog")

    await waitFor(() =>
      expect(rows("path")).toEqual([
        "welding › 0@abb",
        "cell › 0@ur10e",
        "cell › 0@kuka",
      ]),
    )
    expect(rows("app")).toEqual([undefined, "Robot Pad", "Robot Pad"])
  })

  it("gives the rest of the search to a search entry", async () => {
    const { assign } = watchNavigation()
    const { user, field } = renderField()
    await user.type(field, "wiki gripper")

    await waitFor(() =>
      expect(rows()).toEqual(["Search in the robot wiki: gripper"]),
    )
    await user.keyboard("{Enter}")
    expect(assign).toHaveBeenCalledWith("/cell/robot-wiki/?q=gripper")
  })

  it("shows a details page as its thing in the group of the thing, and a page of each cell with its title in the pages", async () => {
    const settingsFile = {
      ...SETTINGS_FILE,
      entries: [
        ...SETTINGS_FILE.entries,
        {
          id: "cell-backup",
          kind: "page",
          for: "cell",
          title: { en: "Cell backup" },
          link: "cells/{cell}/settings#backup",
        },
      ],
    }
    const { user, field } = renderField({
      fetch: fakeFetch({
        ...FILES,
        "/settings/search-index.json": settingsFile,
      }),
    })

    await user.type(field, "abb")
    await waitFor(() => expect(rows()).toEqual(["abb", "0@abb"]))
    expect(rows("path")).toEqual([
      "welding · ABB · ABB_1200",
      "welding · ABB_1200",
    ])
    expect(
      screen.getByRole("group", { name: "Robot controllers" }),
    ).toBeTruthy()
    expect(rowIcons()).toEqual([
      groupIcon("controllers"),
      groupIcon("motion-groups"),
    ])

    await user.clear(field)
    await user.type(field, "backup welding")
    await waitFor(() => expect(rows()).toEqual(["Cell backup"]))
    expect(rows("path")).toEqual(["welding"])
    expect(screen.getByRole("group", { name: "Pages" })).toBeTruthy()
    expect(rowIcons()).toEqual([groupIcon("pages")])
  })

  describe("the keys", () => {
    it("move the selection with the arrow keys, and open the selected result with Enter", async () => {
      const { assign } = watchNavigation()
      const { user, field } = renderField({ currentApp: "settings" })
      await user.type(field, "jog")
      await waitFor(() => expect(rows()).toHaveLength(3))

      expect(selectedRow()).toBe(0)
      expect(field.getAttribute("aria-activedescendant")).toBe(
        screen.getAllByRole("option")[0]?.id,
      )
      await user.keyboard("{ArrowDown}")
      expect(selectedRow()).toBe(1)
      await user.keyboard("{ArrowUp}{ArrowUp}")
      // From the first row to the last
      expect(selectedRow()).toBe(2)

      await user.keyboard("{Enter}")
      expect(assign).toHaveBeenCalledWith(
        "/welding/robot-pad/?motionGroup=0%40abb",
      )
      expect(field.value).toBe("")
      expect(field.getAttribute("aria-expanded")).toBe("false")
    })

    it("clear the field with Esc, and close the list with a second Esc", async () => {
      const { user, field } = renderField()
      await user.type(field, "jog")
      await user.keyboard("{Escape}")
      expect(field.value).toBe("")
      expect(field.getAttribute("aria-expanded")).toBe("true")

      await user.keyboard("{Escape}")
      expect(field.getAttribute("aria-expanded")).toBe("false")
      expect(screen.queryByRole("listbox")).toBeNull()
    })

    it("lead to the field with Ctrl+K from every page", async () => {
      const { user, field } = renderField()
      expect(document.activeElement).not.toBe(field)

      await user.keyboard("{Control>}k{/Control}")
      expect(document.activeElement).toBe(field)
      expect(field.getAttribute("aria-expanded")).toBe("true")
    })

    it("lead to the field with /, but not while another field has the focus", async () => {
      const user = userEvent.setup()
      render(
        <>
          <input aria-label="Name" />
          <NovaSearchField
            apps={appsFor()}
            session={NO_AUTH}
            fetch={fakeFetch()}
          />
        </>,
      )
      const field = screen.getByRole("combobox")
      const other = screen.getByRole("textbox", { name: "Name" })

      await user.click(other)
      await user.keyboard("/")
      expect(document.activeElement).toBe(other)

      await user.click(document.body)
      await user.keyboard("/")
      expect(document.activeElement).toBe(field)
    })

    it("leave Ctrl+K to the app without the shortcut", async () => {
      const { user, field } = renderField({ shortcut: false })
      await user.keyboard("{Control>}k{/Control}")
      expect(document.activeElement).not.toBe(field)
    })
  })

  // The list closes when the field loses the focus: a list that opens
  // without the focus would stay open
  describe("the list opens only while the field has the focus", () => {
    function expectOpenWithFocus(field: HTMLElement, isOpen: boolean) {
      expect(field.getAttribute("aria-expanded")).toBe(String(isOpen))
      expect(document.activeElement === field).toBe(isOpen)
    }

    it.each([
      ["the search icon", ".MuiInputAdornment-positionStart"],
      ["the key hint", ".MuiInputAdornment-positionEnd"],
    ])("a click on %s puts the focus into the field, and a click outside closes the list", async (_, selector) => {
      const { user, field } = renderField()
      const part = field
        .closest(".MuiInputBase-root")
        ?.querySelector<HTMLElement>(selector)
      if (!part) throw new Error(`No ${selector} in the field`)

      await user.click(part)
      expectOpenWithFocus(field, true)
      await user.click(document.body)
      expectOpenWithFocus(field, false)
    })

    it("the clear button puts the focus into the field", async () => {
      const { user, field } = renderField()
      await user.type(field, "jog")
      await user.click(document.body)
      expectOpenWithFocus(field, false)
      expect(field.value).toBe("jog")

      await user.click(screen.getByRole("button", { name: "Clear search" }))
      expect(field.value).toBe("")
      expectOpenWithFocus(field, true)
      await user.click(document.body)
      expectOpenWithFocus(field, false)
    })

    it("the clear button with the keyboard: Enter puts the focus into the field, Esc opens no list", async () => {
      const { user, field } = renderField()
      await user.type(field, "jog")
      await user.tab()
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Clear search" }),
      )
      expectOpenWithFocus(field, false)
      await user.keyboard("{Enter}")
      expect(field.value).toBe("")
      expectOpenWithFocus(field, true)

      await user.type(field, "jog")
      await user.tab()
      await user.keyboard("{Escape}")
      expect(field.value).toBe("")
      expect(field.getAttribute("aria-expanded")).toBe("false")
    })

    it("closes a list that the app keeps open on a pointer press outside the field and the list", async () => {
      const onOpenChange = vi.fn()
      const { user } = renderField({ open: true, onOpenChange })

      await user.click(screen.getByRole("listbox"))
      expect(onOpenChange).not.toHaveBeenCalled()
      await user.click(document.body)
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    it("opens no list with Ctrl+K while a dialog of the app keeps the focus", async () => {
      const user = userEvent.setup()
      render(
        <>
          <NovaSearchField
            apps={appsFor()}
            session={NO_AUTH}
            things={THINGS}
            fetch={fakeFetch()}
          />
          <Dialog open>
            <TextField label="Name" autoFocus />
          </Dialog>
        </>,
      )
      const name = screen.getByRole("textbox", { name: "Name" })
      await waitFor(() => expect(document.activeElement).toBe(name))

      await user.keyboard("{Control>}k{/Control}")
      // The dialog hides the rest of the page from the accessibility tree
      const field = screen.getByRole("combobox", { hidden: true })
      expect(field.getAttribute("aria-expanded")).toBe("false")
      // The focus trap of the dialog keeps the focus: on its container
      expect(document.activeElement).not.toBe(field)
      expect(
        screen
          .getByRole("dialog")
          .closest(".MuiDialog-root")
          ?.contains(document.activeElement),
      ).toBe(true)
    })
  })

  describe("opening a result", () => {
    it("opens a link of the current app with the navigation of the app", async () => {
      const { assign } = watchNavigation()
      const onNavigate = vi.fn()
      const { user, field } = renderField({
        currentApp: "cell/robot-pad",
        onNavigate,
      })
      await user.type(field, "jog")
      await waitFor(() => expect(rows()).toHaveLength(3))
      await user.keyboard("{Enter}")

      expect(onNavigate).toHaveBeenCalledWith(
        "/cell/robot-pad/?motionGroup=0%40ur10e",
        "/?motionGroup=0%40ur10e",
      )
      expect(assign).not.toHaveBeenCalled()
    })

    it("opens a link of another app with a page load in the same tab", async () => {
      const { assign, openTab } = watchNavigation()
      const onNavigate = vi.fn()
      const { user, field } = renderField({
        currentApp: "cell/robot-pad",
        onNavigate,
      })
      await user.type(field, "backup")
      await waitFor(() => expect(rows()).toEqual(["Configuration backup"]))
      await user.click(screen.getByRole("option"))

      expect(assign).toHaveBeenCalledWith("/settings/system#backup")
      expect(onNavigate).not.toHaveBeenCalled()
      expect(openTab).not.toHaveBeenCalled()
    })

    it("opens a link of Documentation in a new tab", async () => {
      const { assign, openTab } = watchNavigation()
      const docsFile = {
        version: 1,
        entries: [
          {
            id: "start",
            kind: "page",
            title: { en: "Getting started" },
            link: "getting-started",
          },
        ],
      }
      const apps = appsFor(NO_AUTH, {
        // Documentation has no search index yet
        adjust: (apps) =>
          apps.map((app) =>
            app.id === "docs"
              ? { ...app, searchIndexUrl: "/docs/search-index.json" }
              : app,
          ),
      })
      const { user, field } = renderField({
        apps,
        fetch: fakeFetch({ ...FILES, "/docs/search-index.json": docsFile }),
      })
      await user.type(field, "getting")
      await waitFor(() => expect(rows()).toEqual(["Getting started"]))
      await user.keyboard("{Enter}")

      expect(openTab).toHaveBeenCalledWith("/docs/getting-started")
      expect(assign).not.toHaveBeenCalled()
    })
  })

  describe("the app's own items", () => {
    const calls: string[] = []
    const robot: NovaSearchItem = {
      key: "robots:cell/ur10e",
      group: "robots",
      title: "ur10e",
      path: ["cell"],
      terms: ["Universal Robots"],
      href: "/settings/cells/cell/robots/ur10e",
      cell: "cell",
      ui: {
        icon: <svg data-testid="robot-icon" />,
        status: { color: "success", text: "Connected" },
        onOpen: () => calls.push("onOpen"),
      },
    }
    const update: NovaSearchItem = {
      key: "actions:update",
      group: "actions",
      title: "Update to NOVA OS 26.9",
      path: [],
      terms: ["upgrade"],
      href: "/settings/system?dialog=update",
      ui: { meta: "Available", iconTone: "primary" },
    }

    it("are found with the entries, with their icon, status and short text, and their group", async () => {
      const { user, field } = renderField({
        currentApp: "settings",
        local: { items: [robot, update] },
        groups: [
          { id: "robots", label: { en: "Robots", de: "Roboter" } },
          ...DEFAULT_SEARCH_GROUPS,
        ],
      })
      await user.type(field, "ur10e")

      // The robot of the app first: the same score as the page of the
      // robot controller in the search index of Settings, and its group
      // comes first
      await waitFor(() => expect(rows()).toEqual(["ur10e", "ur10e", "0@ur10e"]))
      expect(
        screen
          .getAllByRole("group")
          .map((group) => group.getAttribute("aria-label")),
      ).toEqual(["Robots", "Robot controllers", "Motion groups"])
      const robots = screen.getByRole("group", { name: "Robots" })
      expect(within(robots).getByTestId("robot-icon")).toBeTruthy()
      expect(within(robots).getByText("Connected")).toBeTruthy()
      // An item of the app shows no app name
      expect(rows("app")).toEqual([undefined, undefined, undefined])

      await user.clear(field)
      await user.type(field, "upgrade")
      await waitFor(() => expect(rows()).toEqual(["Update to NOVA OS 26.9"]))
      expect(screen.getByText("Available")).toBeTruthy()
    })

    it("run onOpen right before the link opens", async () => {
      calls.length = 0
      const onNavigate = vi.fn(() => calls.push("navigate"))
      const { user, field } = renderField({
        currentApp: "settings",
        onNavigate,
        local: { items: [robot] },
        skipIndexOf: "settings",
      })
      await user.type(field, "ur10e")
      await waitFor(() => expect(rows()).toEqual(["ur10e"]))
      await user.click(screen.getByRole("option"))

      expect(calls).toEqual(["onOpen", "navigate"])
      expect(onNavigate).toHaveBeenCalledWith(
        "/settings/cells/cell/robots/ur10e",
        "/cells/cell/robots/ur10e",
      )
    })

    it("show the first 4 rows of a group, and all after 'Show all'", async () => {
      const poses: NovaSearchItem[] = [1, 2, 3, 4, 5, 6].map((number) => ({
        key: `pose-${number}`,
        group: "poses",
        title: `Pose ${number}`,
        path: [],
        terms: [],
        href: `/cell/robot-pad/?pose=${number}`,
      }))
      const { user, field } = renderField({ local: { items: poses } })
      await user.type(field, "pose")
      await waitFor(() =>
        expect(screen.getByRole("option", { name: "Show all 6" })).toBeTruthy(),
      )
      expect(rows().filter((title) => title?.startsWith("Pose"))).toEqual([
        "Pose 1",
        "Pose 2",
        "Pose 3",
        "Pose 4",
      ])

      await user.click(screen.getByRole("option", { name: "Show all 6" }))
      expect(rows().filter((title) => title?.startsWith("Pose"))).toHaveLength(
        6,
      )
      expect(rows()[selectedRow()]).toBe("Pose 5")
    })
  })

  describe("the empty field", () => {
    it("shows the recent searches, and a chosen one fills the field", async () => {
      localStorage.setItem(
        "nova-recent-searches",
        JSON.stringify(["jog", "backup"]),
      )
      const { user, field } = renderField()
      await user.click(field)

      const recent = screen.getByRole("group", { name: "Recent" })
      expect(
        within(recent)
          .getAllByRole("option")
          .map((option) => option.querySelector("[data-title]")?.textContent),
      ).toEqual(["jog", "backup"])

      await user.click(within(recent).getAllByRole("option")[0] as HTMLElement)
      expect(field.value).toBe("jog")
      await waitFor(() => expect(rows()).toEqual(["Jog", "Jog", "Jog"]))
    })

    it("keeps a search that opened a result as the first recent search", async () => {
      watchNavigation()
      localStorage.setItem("nova-recent-searches", JSON.stringify(["backup"]))
      const { user, field } = renderField()
      await user.type(field, "jog")
      await waitFor(() => expect(rows()).toHaveLength(3))
      await user.keyboard("{Enter}")

      expect(
        JSON.parse(localStorage.getItem("nova-recent-searches") ?? ""),
      ).toEqual(["jog", "backup"])
    })

    it("shows the app's items without a query below the recent searches", async () => {
      localStorage.setItem("nova-recent-searches", JSON.stringify(["jog"]))
      const local: LocalSearchItems = {
        items: [],
        itemsWithoutQuery: [
          {
            key: "attention:kuka",
            group: "needs-attention",
            title: '"kuka" has an error',
            path: ["cell"],
            terms: [],
            href: "/settings/cells/cell/robots/kuka",
            ui: { iconTone: "error" },
          },
        ],
      }
      const { user, field } = renderField({
        local,
        groups: [
          { id: "needs-attention", label: "Needs attention" },
          ...DEFAULT_SEARCH_GROUPS,
        ],
      })
      await user.click(field)

      expect(rows()).toEqual(["jog", '"kuka" has an error'])
      expect(
        screen.getByRole("group", { name: "Needs attention" }),
      ).toBeTruthy()
    })

    it("tells what the search finds when there is nothing to show", async () => {
      const { user, field } = renderField()
      await user.click(field)
      expect(screen.queryAllByRole("option")).toEqual([])
      expect(
        screen.getByText(/The search finds pages, actions and robots/),
      ).toBeTruthy()
    })
  })

  it("shows that it searches while the search indexes load", async () => {
    const { fetch, answer } = pendingFetch()
    const { user, field } = renderField({ fetch })
    await user.type(field, "wiki")

    expect(screen.getByText("Searching …")).toBeTruthy()
    expect(screen.getByRole("progressbar")).toBeTruthy()
    answer()
    await waitFor(() => expect(rows()).toEqual(["Robot wiki"]))
    expect(screen.queryByRole("progressbar")).toBeNull()
  })

  it("gives the list no role of a tooltip, and announces that it finds nothing", async () => {
    const { user, field } = renderField()
    await user.type(field, "xyzzy")

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain(
        'No results for "xyzzy"',
      ),
    )
    const listbox = screen.getByRole("listbox")
    expect(listbox.closest('[role="tooltip"]')).toBeNull()
    expect(listbox.closest('[role="presentation"]')).not.toBeNull()
  })

  it("says when it finds nothing", async () => {
    const { user, field } = renderField()
    await user.type(field, "xyzzy")
    await waitFor(() =>
      expect(screen.getByText('No results for "xyzzy"')).toBeTruthy(),
    )
  })

  it("shows its texts in German", async () => {
    await inGerman()
    const { user, field } = renderField({ currentApp: "settings" })
    expect(field.getAttribute("placeholder")).toBe("Suchen")
    await user.type(field, "verfahren")

    await waitFor(() =>
      expect(rows()).toEqual(["Verfahren", "Verfahren", "Verfahren"]),
    )
    expect(screen.getByRole("group", { name: "Aktionen" })).toBeTruthy()
  })

  it("shows the new language when the language of the library changes", async () => {
    const { user, field } = renderField({ currentApp: "settings" })
    await user.type(field, "jog")
    await waitFor(() => expect(rows()).toEqual(["Jog", "Jog", "Jog"]))

    await act(() => i18n.changeLanguage("de"))
    onTestFinished(async () => {
      await i18n.changeLanguage("en")
    })

    // The texts of the library and the texts of the search indexes
    expect(field.getAttribute("placeholder")).toBe("Suchen")
    expect(screen.getByRole("group", { name: "Aktionen" })).toBeTruthy()
    expect(rows()).toEqual(["Verfahren", "Verfahren", "Verfahren"])
  })

  it("shows the search as the user typed it when it finds nothing", async () => {
    const { user, field } = renderField()
    await user.type(field, `a&b<c>"d"`)
    await waitFor(() =>
      expect(screen.getByText(`No results for "a&b<c>"d""`)).toBeTruthy(),
    )
  })

  it("opens with the handle that it gives to the app", async () => {
    const ref = createRef<NovaSearchFieldHandle>()
    const { field } = renderField({ ref })

    act(() => ref.current?.focusAndOpen())

    expect(document.activeElement).toBe(field)
    expect(field.getAttribute("aria-expanded")).toBe("true")
  })

  it.each(
    APP_DEFAULT_NAMESPACES,
  )("leaves the parts of the app in the list with the i18n of the app, and shows its own texts with the i18n of the library (defaultNS of the app: %s)", async (defaultNS) => {
    const user = userEvent.setup()
    const item = (key: string, group: string) => ({
      key,
      group,
      title: `Pose ${key}`,
      path: [],
      terms: [],
      href: `/cell/robot-pad/?pose=${key}`,
    })
    render(
      <I18nextProvider i18n={await createAppI18n()} defaultNS={defaultNS}>
        <NovaSearchField
          apps={appsFor()}
          session={NO_AUTH}
          things={THINGS}
          fetch={fakeFetch()}
          local={{
            items: [
              // The React icon of an item of the app
              {
                ...item("a", "poses"),
                ui: { icon: <AppText testId="item" /> },
              },
              // The icon of a group of the app
              item("b", "tools"),
            ],
          }}
          groups={[
            { id: "poses", label: "Poses" },
            { id: "tools", label: "Tools", icon: <AppText testId="group" /> },
            ...DEFAULT_SEARCH_GROUPS,
          ]}
        />
      </I18nextProvider>,
    )
    const field = screen.getByRole("combobox")
    await user.type(field, "pose")

    await waitFor(() =>
      expect(screen.getByTestId("item").textContent).toBe(APP_TEXT),
    )
    expect(screen.getByTestId("group").textContent).toBe(APP_TEXT)
    expect(field.getAttribute("placeholder")).toBe("Search")
    expect(screen.getByRole("group", { name: "Poses" })).toBeTruthy()
  })
})

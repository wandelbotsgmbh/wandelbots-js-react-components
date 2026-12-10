import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { I18nextProvider } from "react-i18next"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import {
  APP_DEFAULT_NAMESPACES,
  APP_TEXT,
  AppText,
  createAppI18n,
} from "../__fixtures__/appI18n"
import {
  appsFor,
  NO_AUTH,
  sessionWith,
  THINGS,
} from "../__fixtures__/searchFixtures"
import {
  i18n,
  NovaHeader,
  type NovaHeaderProps,
  type NovaSession,
  useNovaApps,
} from "../index"

function renderHeader(props: Partial<NovaHeaderProps> = {}) {
  const user = userEvent.setup()
  render(<NovaHeader apps={appsFor()} currentApp="cell/robot-pad" {...props} />)
  return { user }
}

/** The texts of the library in German, until the end of the test */
async function inGerman() {
  await i18n.changeLanguage("de")
  onTestFinished(async () => {
    await i18n.changeLanguage("en")
  })
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Robot Pad|Setup/ }))
  // Base UI shows the menu a moment after the click
  return screen.findByRole("menu", { name: "Apps" })
}

/**
 * The items of the menu and its cell headings, in their order. The apps of
 * a cell are in a group, with the name of the cell as its label.
 */
function menuContent(menu: HTMLElement): (string | null)[] {
  return Array.from(menu.children).flatMap((item) => {
    const role = item.getAttribute("role")
    if (role === "menuitem") return [item.textContent]
    if (role === "group") {
      const [label, ...items] = Array.from(item.children)
      return [
        `# ${label?.textContent}`,
        ...items.map((groupItem) => groupItem.textContent),
      ]
    }
    return ["---"]
  })
}

const INSTALLED_APPS = { cell: [{ name: "robot-wiki" }] }

/** The header with the apps that the session may open */
function HeaderFor({ session }: { session: NovaSession }) {
  const apps = useNovaApps({
    cells: THINGS.cells,
    installedApps: INSTALLED_APPS,
    session,
  })
  return <NovaHeader apps={apps} currentApp="cell/robot-pad" />
}

describe("NovaHeader", () => {
  it("shows the icon and the name of the current app", () => {
    renderHeader()
    const button = screen.getByRole("button", { name: "Robot Pad" })
    expect(button.getAttribute("aria-haspopup")).toBe("menu")
    expect(button.querySelector("img")?.getAttribute("src")).toBe(
      "/img/app_icons/robot_pad.svg",
    )
  })

  it("lists the homescreen, the system apps, and the apps of each cell under its name", async () => {
    const { user } = renderHeader()
    const menu = await openMenu(user)

    expect(menuContent(menu)).toEqual([
      "Homescreen",
      "---",
      "App Store",
      "Documentation",
      "NOVA API",
      "Setup",
      "---",
      "# cell",
      "Robot Pad",
      "Signals",
      "robot-wiki",
      "---",
      "# welding",
      "Robot Pad",
      "Signals",
    ])
  })

  it("shows no cell names with only one cell", async () => {
    const { user } = renderHeader({
      apps: appsFor(NO_AUTH, { cells: [{ name: "cell" }] }),
    })
    const menu = await openMenu(user)
    expect(menuContent(menu).filter((item) => item?.startsWith("#"))).toEqual(
      [],
    )
  })

  it("lists only the apps that the user may open", async () => {
    const user = userEvent.setup()
    // An operator of the cell "cell": no App Store, NOVA API, Settings and
    // installed apps, and nothing of the cell "welding"
    render(<HeaderFor session={sessionWith(["can_access_cells", ["cell"]])} />)
    const menu = await openMenu(user)

    expect(menuContent(menu)).toEqual([
      "Homescreen",
      "---",
      "Documentation",
      "---",
      "Robot Pad",
      "Signals",
    ])
  })

  it("marks the current app", async () => {
    const { user } = renderHeader()
    const menu = await openMenu(user)
    const current = within(menu)
      .getAllByRole("menuitem")
      .filter((item) => item.getAttribute("aria-current") === "page")

    expect(current).toHaveLength(1)
    expect(current[0]?.getAttribute("href")).toBe("/cell/robot-pad")
  })

  it("leads to each app, Documentation in a new tab", async () => {
    const { user } = renderHeader()
    const menu = await openMenu(user)
    const link = (name: string) =>
      within(menu).getAllByRole("menuitem", { name })[0]

    expect(link("Homescreen")?.getAttribute("href")).toBe("/")
    expect(link("Setup")?.getAttribute("href")).toBe("/settings")
    expect(link("Setup")?.getAttribute("target")).toBeNull()
    expect(link("Documentation")?.getAttribute("href")).toBe("/docs")
    expect(link("Documentation")?.getAttribute("target")).toBe("_blank")
  })

  it("opens the start page of the current app with the navigation of the app", async () => {
    const onNavigate = vi.fn()
    const { user } = renderHeader({ onNavigate })
    const menu = await openMenu(user)
    const current = within(menu)
      .getAllByRole("menuitem")
      .find((item) => item.getAttribute("aria-current") === "page")
    await user.click(current as HTMLElement)

    expect(onNavigate).toHaveBeenCalledWith("/cell/robot-pad", "/")
  })

  it("shows the name of a page that is no app, and no homescreen item when the app says so", async () => {
    const { user } = renderHeader({
      currentApp: undefined,
      appName: "Setup",
      homeHref: null,
    })
    const menu = await openMenu(user)
    expect(menuContent(menu)[0]).toBe("App Store")
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .some((item) => item.getAttribute("aria-current") === "page"),
    ).toBe(false)
  })

  it("names its button with the name of the menu when the current app is not in the list", () => {
    // While the session loads, the list has only Documentation
    renderHeader({ apps: appsFor(NO_AUTH, { session: undefined }) })
    expect(screen.getByRole("button", { name: "Apps" })).toBeTruthy()
  })

  it("shows the search in the middle and the parts of the app on the right", () => {
    renderHeader({
      search: <input aria-label="Search" />,
      end: <button type="button">Servo on</button>,
    })
    const header = screen.getByRole("banner")
    expect(within(header).getByRole("textbox", { name: "Search" })).toBeTruthy()
    expect(
      within(header).getByRole("button", { name: "Servo on" }),
    ).toBeTruthy()
  })

  it("shows its texts in German", async () => {
    await inGerman()
    const { user } = renderHeader({ currentApp: "settings" })
    expect(screen.getByRole("button", { name: "Einrichtung" })).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Einrichtung" }))
    const menu = await screen.findByRole("menu", { name: "Apps" })
    expect(menuContent(menu).slice(0, 3)).toEqual([
      "Startseite",
      "---",
      "App Store",
    ])
  })

  it("shows the new language when the language of the library changes", async () => {
    const { user } = renderHeader({ currentApp: "settings" })
    expect(screen.getByRole("button", { name: "Setup" })).toBeTruthy()

    await act(() => i18n.changeLanguage("de"))
    onTestFinished(async () => {
      await i18n.changeLanguage("en")
    })

    await user.click(screen.getByRole("button", { name: "Einrichtung" }))
    const menu = await screen.findByRole("menu", { name: "Apps" })
    expect(menuContent(menu).slice(0, 3)).toEqual([
      "Startseite",
      "---",
      "App Store",
    ])
    expect(
      within(menu).getByRole("menuitem", { name: "Dokumentation" }),
    ).toBeTruthy()
  })

  it.each(
    APP_DEFAULT_NAMESPACES,
  )("leaves the parts of the app with the i18n of the app, and shows its own texts with the i18n of the library (defaultNS of the app: %s)", async (defaultNS) => {
    const user = userEvent.setup()
    render(
      <I18nextProvider i18n={await createAppI18n()} defaultNS={defaultNS}>
        <NovaHeader
          apps={appsFor()}
          currentApp="cell/robot-pad"
          appIcon={<AppText testId="app-icon" />}
          search={<AppText testId="search" />}
          end={<AppText testId="end" />}
        />
      </I18nextProvider>,
    )

    for (const testId of ["app-icon", "search", "end"]) {
      expect(screen.getByTestId(testId).textContent).toBe(APP_TEXT)
    }
    await user.click(screen.getByRole("button", { name: /Robot Pad/ }))
    const menu = await screen.findByRole("menu", { name: "Apps" })
    expect(menuContent(menu)[0]).toBe("Homescreen")
  })
})

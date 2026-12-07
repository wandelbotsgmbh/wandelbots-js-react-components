import { expect, type Locator, type Page, test } from "@playwright/test"
import { openPage, screenshot, screenshotOnFailure } from "./helpers"
import { testData } from "./testData"

// The page Search: NovaHeader and NovaSearchField of /search on the instance.
// The playground is the current app; its search index is
// playground/public/search-index.json (its format: a unit test in
// src/search/format/playgroundSearchIndex.test.ts).

test.afterEach(screenshotOnFailure("search"))

/** The search field of the header */
function searchField(page: Page) {
  return page.getByRole("combobox", { name: "Search" })
}

/**
 * The title of a row, exactly. Not getByText with `exact`: it also finds a
 * marked part of a title, such as "Jog" of "Jogging".
 */
function rowTitle(page: Page, title: string): Locator {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return page.locator("[data-title]", { hasText: new RegExp(`^${escaped}$`) })
}

/**
 * The rows of the playground, the current app, with this title and a path
 * that contains `path`. A row of another app shows the name of its app, such
 * as a details page of Settings for the same motion group.
 */
function resultRows(page: Page, title: string, path: string): Locator {
  return page
    .getByRole("option")
    .filter({ has: rowTitle(page, title) })
    .filter({ has: page.locator("[data-path]", { hasText: path }) })
    .filter({ hasNot: page.locator("[data-app]") })
}

test("shows the playground as the current app, and the apps of the instance in the app menu", async ({
  page,
}) => {
  await openPage(page, "search")
  const current = page.getByRole("button", { name: "Playground" })
  await expect(current).toHaveAttribute("aria-haspopup", "menu")

  await current.click()
  const menu = page.getByRole("menu", { name: "Apps" })
  // The system apps (an instance without authorization shows all of them)
  // and NOVA's own apps of the cell. `first`: an instance with more cells
  // has Robot Pad and Signals once per cell.
  for (const name of [
    "Homescreen",
    "App Store",
    "Documentation",
    "NOVA API",
    "Setup",
    "Robot Pad",
    "Signals",
  ]) {
    await expect(
      menu.getByRole("menuitem", { name, exact: true }).first(),
    ).toBeVisible()
  }
  const playground = menu.getByRole("menuitem", {
    name: "Playground",
    exact: true,
  })
  await expect(playground).toHaveAttribute("aria-current", "page")
  await expect(playground).toHaveAttribute("href", "/")

  // The icons of the apps come from the instance (forwarded /img/app_icons).
  // An icon that does not load becomes an SVG: then there is no image.
  const setupIcon = menu
    .getByRole("menuitem", { name: "Setup", exact: true })
    .locator("img")
  await expect
    .poll(() =>
      setupIcon.evaluate(
        (image) =>
          (image as HTMLImageElement).complete &&
          (image as HTMLImageElement).naturalWidth > 0,
      ),
    )
    .toBe(true)
  await screenshot(page, "search-app-menu")
})

test("leads to the field with Ctrl+K, and finds the motion group of the test robot by its name", async ({
  page,
}) => {
  await openPage(page, "search")
  const field = searchField(page)
  await expect(field).toBeVisible()
  // The shortcut works as soon as the field has registered it
  await expect(async () => {
    await page.keyboard.press("Control+k")
    await expect(field).toBeFocused({ timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  await expect(field).toHaveAttribute("aria-expanded", "true")

  const { motionGroup } = testData()
  await page.keyboard.type(motionGroup)
  // The details row of the motion group: its name is its title
  const group = page.getByRole("group", { name: "Motion groups" })
  await expect(
    group
      .getByRole("option")
      .filter({ has: rowTitle(page, motionGroup) })
      .filter({ hasNot: page.locator("[data-app]") }),
  ).toBeVisible()
})

test("finds Jogging for the motion group of the test robot, and opens the jogging page with it", async ({
  page,
}) => {
  await openPage(page, "search")
  const { controller, motionGroup } = testData()
  await searchField(page).click()
  // With "jog" alone, the list shows 4 rows of a group: the cell can have
  // more robots that come before the test robot
  await page.keyboard.type(`jog ${controller}`)

  const jogging = resultRows(page, "Jogging", motionGroup)
  await expect(jogging).toBeVisible()
  await expect(page.getByRole("group", { name: "Pages" })).toBeVisible()
  await screenshot(page, "search-jog")

  // A normal page load of the link of the playground
  await jogging.click()
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get("page") === "jogging" &&
      url.searchParams.get("motionGroup") === motionGroup,
  )
  await expect(page).toHaveTitle("Jogging · Playground")
  // The motion group select of the top bar, and a part of the jogging page
  await expect(
    page.getByRole("combobox").filter({ hasText: motionGroup }),
  ).toBeVisible()
  await expect(
    page.getByText("Exact (MotionGroupVisualizerExact, no smoothing)"),
  ).toBeVisible()
})

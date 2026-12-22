import { expect, type Locator, type Page, test } from "@playwright/test"
import {
  activateRobot,
  controllerState,
  deactivateRobot,
  expectModelDrawn,
  grabJointKnob,
  jogPress,
  jointPositions,
  millimeters,
  openPage,
  screenshot,
  screenshotOnFailure,
} from "./helpers"

// The page Building blocks: the small parts alone. The slider, the gizmo and
// the buttons jog with the session, which moves only an activated robot:
// their tests activate it first with the switch of the top bar. The older
// controls have a JoggingStore of their own and need no activation.

test.afterEach(screenshotOnFailure("building-blocks"))
test.afterEach(deactivateRobot)

/** A section of the page, by its heading */
function section(page: Page, title: string) {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
}

/**
 * Opens the page, and waits for the older controls: they load on their own,
 * after the rest, and move the sections below them when they show. A slider
 * that moves away from under the pointer stops its joint, as it should.
 */
async function openBuildingBlocks(page: Page) {
  await openPage(page, "building-blocks")
  await expect(
    section(page, "JoggingCartesianAxisControl").getByRole("button").first(),
  ).toBeVisible()
}

/** The center of an element on the page, in px */
async function centerOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error("The element is not on the page")
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test("shows the sections and the states of LoadingCover", async ({ page }) => {
  await openBuildingBlocks(page)
  for (const title of [
    "JoggingCartesianAxisControl",
    "JoggingJointValueControl",
    "VelocitySlider and VelocitySliderLabel",
    "JoggingGizmo and JoggingGizmoOrientation",
    "JoggingButtons",
    "JoggingJointSlider",
    "LoadingCover and LoadingErrorMessage",
    "NoMotionGroupModal",
  ]) {
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible()
  }

  const covers = section(page, "LoadingCover and LoadingErrorMessage")
  // Loading, and loading for a long time: the text for a slow load shows
  // only after softTimeout
  await expect(
    covers.getByText("Loading the robot", { exact: true }),
  ).toHaveCount(2)
  await expect(
    covers
      .getByText("This is taking longer than expected...")
      .filter({ visible: true }),
  ).toHaveCount(1)
  // An error, and LoadingErrorMessage alone
  await expect(
    covers.getByText(
      "Error while loading the robot - Example error: the controller did not answer within 5 seconds",
    ),
  ).toBeVisible()
  await expect(
    covers.getByText(
      "Error while loading the robot - Example error: the model is missing",
    ),
  ).toBeVisible()
  await screenshot(page, "building-blocks-sections")
})

test("shows the jog controls as off until the robot is activated, and leaves its controller in monitor mode", async ({
  page,
}) => {
  await openBuildingBlocks(page)
  const zPlus = section(page, "JoggingButtons")
    .getByRole("button", { name: "Jog Z+" })
    .first()
  const j1 = section(page, "JoggingJointSlider").getByRole("slider", {
    name: "J1 Base",
  })
  await expect(zPlus).toBeDisabled()
  await expect(j1).toHaveAttribute("aria-disabled", "true")
  // NOVA switches a controller to control mode by itself for a jog
  expect((await controllerState()).mode).toBe("MODE_MONITOR")

  await activateRobot(page)
  await expect(zPlus).toBeEnabled()
  await expect(j1).not.toHaveAttribute("aria-disabled", "true")
})

test("jogs the TCP with JoggingCartesianAxisControl", async ({ page }) => {
  await openBuildingBlocks(page)
  // The buttons of the controls of X, Y and Z come first: X-, X+, Y-, ...
  const xPlus = section(page, "JoggingCartesianAxisControl")
    .getByRole("button")
    .nth(1)
  await expect(xPlus).toBeEnabled()
  // The control of X: the 2 buttons and the TCP position between them
  const x = xPlus.locator("..")
  await expect(x).toContainText(/\d mm/)
  const before = millimeters(await x.innerText())

  await jogPress(
    page,
    xPlus,
    async () => millimeters(await x.innerText()) > before + 3,
  )
  await screenshot(page, "building-blocks-tcp-x")
})

test("jogs the TCP up along Z with JoggingGizmo", async ({ page }) => {
  await openBuildingBlocks(page)
  await activateRobot(page)
  // The gizmo section's 3D view: the RobotControlPanel section has one too
  await expectModelDrawn(
    section(page, "JoggingGizmo and JoggingGizmoOrientation"),
  )
  // The first gizmo jogs; the two small ones show the disabled and the
  // active state
  const zPlus = section(page, "JoggingGizmo and JoggingGizmoOrientation")
    .getByRole("button", { name: "Jog Z+" })
    .first()
  await expect(zPlus).toBeEnabled()
  // The TCP position in the control of Z (buttons X-, X+, Y-, Y+, Z-, Z+),
  // which reads the same robot
  const z = section(page, "JoggingCartesianAxisControl")
    .getByRole("button")
    .nth(4)
    .locator("..")
  await expect(z).toContainText(/\d mm/)
  const before = millimeters(await z.innerText())

  await jogPress(
    page,
    zPlus,
    async () => millimeters(await z.innerText()) > before + 3,
  )
  await screenshot(page, "building-blocks-gizmo-z")
})

test("jogs a joint toward where JoggingJointSlider's knob is dragged, turns it around when the goal passes it, and stops it on release", async ({
  page,
}) => {
  await openBuildingBlocks(page)
  await activateRobot(page)
  const j1 = section(page, "JoggingJointSlider").getByRole("slider", {
    name: "J1 Base",
  })
  await expect(j1).not.toHaveAttribute("aria-disabled", "true")
  const before = (await jointPositions())[0]

  // Its knob dragged to a goal 20° above the joint
  const beforeDegrees = (before * 180) / Math.PI
  const knob = await grabJointKnob(page, j1)
  try {
    await knob.dragTo(beforeDegrees + 20)
    await expect
      .poll(async () => (await jointPositions())[0], {
        message: "Joint 1 turns toward the goal while its knob is held",
        // On a CI runner, the jogging connection can need more than 10 s
        timeout: 30_000,
      })
      .toBeGreaterThan(before + 0.01)

    // Still held, the knob is dragged below the joint: it turns around,
    // with the stop and the start of the other way in one event
    const turnedAt = (await jointPositions())[0]
    await knob.dragTo(beforeDegrees - 20)
    await expect
      .poll(async () => (await jointPositions())[0], {
        message: "Joint 1 turns around when the goal passes it",
        timeout: 30_000,
      })
      .toBeLessThan(turnedAt - 0.01)
  } finally {
    await page.mouse.up()
  }

  // Released: joint 1 stands still, two readings in a row the same
  let last = Number.NaN
  await expect
    .poll(
      async () => {
        const now = (await jointPositions())[0]
        const still = Math.abs(now - last) < 1e-5
        last = now
        return still
      },
      {
        message: "Joint 1 stops on release",
        intervals: [500],
        timeout: 15_000,
      },
    )
    .toBe(true)
  await screenshot(page, "building-blocks-joint-sliders")
})

test("jogs the TCP up along Z with JoggingButtons", async ({ page }) => {
  await openBuildingBlocks(page)
  await activateRobot(page)
  // The first buttons jog; the two sets below show the disabled and the
  // active state
  const zPlus = section(page, "JoggingButtons")
    .getByRole("button", { name: "Jog Z+" })
    .first()
  await expect(zPlus).toBeEnabled()
  // The TCP position in the control of Z, which reads the same robot
  const z = section(page, "JoggingCartesianAxisControl")
    .getByRole("button")
    .nth(4)
    .locator("..")
  await expect(z).toContainText(/\d mm/)
  const before = millimeters(await z.innerText())

  await jogPress(
    page,
    zPlus,
    async () => millimeters(await z.innerText()) > before + 3,
  )
  await expect(zPlus).toHaveAttribute("aria-pressed", "false")
  await screenshot(page, "building-blocks-buttons-z")
})

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true })

  test("JoggingButtons are tall enough for a finger", async ({ page }) => {
    await openBuildingBlocks(page)
    const buttons = section(page, "JoggingButtons").getByRole("button", {
      name: /^Jog [XYZ][+-]$/,
    })
    await expect(buttons.first()).toBeVisible()
    const heights = await buttons.evaluateAll((all) =>
      all.map((button) => (button as HTMLElement).offsetHeight),
    )
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  })
})

/** The numbers of a text, e.g. of the TCP orientation in degrees */
function numbersOf(text: string) {
  return (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
}

test("turns the TCP about Z with JoggingGizmo in rotate mode", async ({
  page,
}) => {
  await openBuildingBlocks(page)
  await activateRobot(page)
  // The gizmo section's 3D view: the RobotControlPanel section has one too
  await expectModelDrawn(
    section(page, "JoggingGizmo and JoggingGizmoOrientation"),
  )
  const gizmos = section(page, "JoggingGizmo and JoggingGizmoOrientation")
  await gizmos.getByRole("button", { name: "Rotate" }).click()
  // The first gizmo jogs, as in translate mode. Its handle is the round
  // button on the arrowhead.
  const rzPlus = gizmos.getByRole("button", { name: "Jog Rz+" }).first()
  await expect(rzPlus).toBeEnabled()
  const orientation = gizmos.getByTestId("tcp-orientation")
  await expect(orientation).toContainText(/\d°/)
  const before = numbersOf(await orientation.innerText())

  await jogPress(page, rzPlus, async () => {
    // A turn about Z changes the rotation vector in more than one number
    const now = numbersOf(await orientation.innerText())
    const change = now.reduce(
      (sum, value, i) => sum + Math.abs(value - before[i]),
      0,
    )
    return change > 1
  })
  await screenshot(page, "building-blocks-gizmo-rz")
})

test("turns JoggingGizmo like the tool when it jogs along the tool's axes", async ({
  page,
}) => {
  await openBuildingBlocks(page)
  await activateRobot(page)
  // The gizmo section's 3D view: the RobotControlPanel section has one too
  await expectModelDrawn(
    section(page, "JoggingGizmo and JoggingGizmoOrientation"),
  )
  const gizmos = section(page, "JoggingGizmo and JoggingGizmoOrientation")
  const handles = ["Jog X+", "Jog Y+", "Jog Z+"].map((name) =>
    gizmos.getByRole("button", { name }).first(),
  )
  await expect(handles[0]).toBeEnabled()
  const alongWorld = await Promise.all(handles.map(centerOf))

  // The tool of the start pose is turned against the world frame, so its
  // axes show elsewhere on screen
  await gizmos.getByRole("button", { name: "Tool" }).click()
  await expect
    .poll(
      async () => {
        const alongTool = await Promise.all(handles.map(centerOf))
        return Math.max(
          ...alongTool.map((p, i) =>
            Math.hypot(p.x - alongWorld[i].x, p.y - alongWorld[i].y),
          ),
        )
      },
      { message: "The handles turned like the tool", timeout: 15_000 },
    )
    .toBeGreaterThan(20)

  // Holding a handle moves the TCP along the tool's axes. In a turned frame
  // an axis can point at the viewer, and no press reaches its handle then:
  // hold the first handle that the pointer reaches.
  const axisControls = section(page, "JoggingCartesianAxisControl")
  const position = async () =>
    Promise.all(
      [0, 2, 4].map(async (i) =>
        millimeters(
          await axisControls
            .getByRole("button")
            .nth(i)
            .locator("..")
            .innerText(),
        ),
      ),
    )
  const before = await position()
  let reached: Locator | undefined
  for (const handle of handles) {
    await handle.scrollIntoViewIfNeeded()
    const underThePointer = await handle.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      )
      return hit !== null && element.contains(hit)
    })
    if (underThePointer) {
      reached = handle
      break
    }
  }
  if (!reached) {
    throw new Error("No handle of the tool's axes is under the pointer")
  }
  await jogPress(page, reached, async () => {
    const now = await position()
    return now.reduce((sum, v, i) => sum + Math.abs(v - before[i]), 0) > 3
  })
  await screenshot(page, "building-blocks-gizmo-tool")
})

test("turns JoggingGizmo with the camera of the 3D view", async ({ page }) => {
  await openBuildingBlocks(page)
  // The gizmo section's 3D view: the RobotControlPanel section has one too
  await expectModelDrawn(
    section(page, "JoggingGizmo and JoggingGizmoOrientation"),
  )
  const xPlus = section(page, "JoggingGizmo and JoggingGizmoOrientation")
    .getByRole("button", { name: "Jog X+" })
    .first()
  const viewport = section(
    page,
    "JoggingGizmo and JoggingGizmoOrientation",
  ).getByTestId("viewport")
  await viewport.scrollIntoViewIfNeeded()
  const before = await centerOf(xPlus)

  // Orbit: drag across the 3D view
  const view = await viewport.boundingBox()
  if (!view) throw new Error("No 3D view")
  const y = view.y + view.height / 2
  await page.mouse.move(view.x + view.width * 0.8, y)
  await page.mouse.down()
  await page.mouse.move(view.x + view.width * 0.2, y, { steps: 12 })
  await page.mouse.up()

  await expect
    .poll(
      async () => {
        const after = await centerOf(xPlus)
        return Math.hypot(after.x - before.x, after.y - before.y)
      },
      { message: "The X+ handle turned with the camera", timeout: 15_000 },
    )
    .toBeGreaterThan(20)
  await screenshot(page, "building-blocks-gizmo-orbited")
})

test("fills the box around JoggingGizmo with the largest square that fits, and follows the box's size", async ({
  page,
}) => {
  await openBuildingBlocks(page)
  const box = section(
    page,
    "JoggingGizmo and JoggingGizmoOrientation",
  ).getByTestId("gizmo-box")
  const gizmo = box.getByTestId("jogging-gizmo")

  for (const [width, height] of [
    [200, 300],
    [100, 500],
    [500, 150],
  ]) {
    await box.evaluate(
      (element, [w, h]) => {
        element.style.width = `${w}px`
        element.style.height = `${h}px`
      },
      [width, height],
    )
    // The room inside the box's border
    const room = await box.evaluate((element) =>
      Math.min(element.clientWidth, element.clientHeight),
    )
    await expect
      .poll(async () => {
        const drawn = await gizmo.boundingBox()
        return drawn && [Math.round(drawn.width), Math.round(drawn.height)]
      })
      .toEqual([room, room])
  }
  await screenshot(page, "building-blocks-gizmo-fills-box")
})

test("opens and closes NoMotionGroupModal", async ({ page }) => {
  await openBuildingBlocks(page)
  await page.getByRole("button", { name: "Show NoMotionGroupModal" }).click()
  const modal = page.getByRole("dialog", { name: "No motion group found" })
  await expect(modal).toBeVisible()
  await screenshot(page, "building-blocks-modal")

  await page.getByRole("button", { name: "Close the modal" }).click()
  await expect(modal).toBeHidden()
})

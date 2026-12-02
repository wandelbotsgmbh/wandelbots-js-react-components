import type { NovaConnection } from "../../lib/novaConnection"
import type { InstalledApp } from "../apps/novaApps"
import { type FetchFunction, JSON_REQUEST } from "../fetch"
import {
  type NovaCell,
  type NovaController,
  type NovaMotionGroup,
  type NovaThings,
  primaryMotionGroup,
} from "./novaThings"

/** What `loadNovaThings` reads */
export interface LoadNovaThingsOptions {
  /**
   * The NOVA instance: its URL, or the NOVA client of the app (`Nova` of
   * `@wandelbots/nova-js`, of any version). The search reads only the URL
   * and the access token of the client. A URL sends no token: a cloud
   * instance needs the client of the app.
   */
  readonly nova: NovaConnection
  /** Only these cells. Without it, every cell of `GET /cells`. */
  readonly cells?: readonly string[]
}

/** The NOVA things, and the installed apps that the same answers name */
export interface LoadedNovaThings extends NovaThings {
  /** The installed apps of each cell, from the same answers, for `novaApps` */
  readonly installedApps: Record<string, InstalledApp[]>
  /** How many requests it made */
  readonly requests: number
}

/**
 * Reads the NOVA things through the REST API, for an app that does not have
 * them already. It makes 1 + C + R + M requests: `GET /cells` (not when
 * `cells` is given), then for each of the C cells `GET /cells/{cell}` (its
 * description, robot controllers and installed apps), for each of the R
 * robot controllers its description (its motion groups), and for each of the
 * M motion groups its description (model and TCPs). The requests of one level
 * run at the same time.
 *
 * A request that fails leaves out what it would give: a robot controller that
 * is not connected has no motion groups. The API needs `can_access_system`
 * for the cells and `can_operate_controllers` for the descriptions.
 *
 * The requests are `fetch` calls to the API of the instance, with the access
 * token of the connection. A URL has no token, also when the NOVA client of
 * the library would take a token of an earlier login from the browser
 * storage: a cloud instance needs the client of the app.
 *
 * The search does not use the NOVA client of the library: on some 401, 403
 * and 503 answers it renews the login, or leaves or reloads the page, and the
 * search only leaves out what the user may not read. So the search renews no
 * login: with an expired token, every request answers 401, and there are no
 * cells, robot controllers, motion groups and TCPs until the app renews its
 * login.
 */
export async function loadNovaThings({
  nova,
  cells,
}: LoadNovaThingsOptions): Promise<LoadedNovaThings> {
  return loadNovaThingsWith({ ...novaApiOf(nova), cells })
}

/**
 * The address of the NOVA API of a connection, as the NOVA client of the
 * library reads it (`createNovaClient`), and a `fetch` that sends the access
 * token of the connection: the token of the client, else the one of its
 * configuration. A URL has no token: unlike the client of the library, the
 * search takes no token of an earlier login from the browser storage.
 */
function novaApiOf(nova: NovaConnection): {
  fetch: FetchFunction
  apiBaseUrl: string
} {
  const instanceUrl = typeof nova === "string" ? nova : nova.config.instanceUrl
  const accessToken =
    typeof nova === "string"
      ? undefined
      : (nova.accessToken ?? nova.config.accessToken ?? undefined)
  const headers: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {}
  return {
    apiBaseUrl: novaApiUrl(instanceUrl),
    // The `fetch` of the browser, read at each call: a test can replace it
    fetch: (url, init) =>
      globalThis.fetch(url, {
        ...init,
        headers: { ...init?.headers, ...headers },
      }),
  }
}

/**
 * The base URL of the NOVA API, as the NOVA client of the library reads the
 * URL of the instance (`parseNovaInstanceUrl` of nova-js): a URL without a
 * scheme gets https for a host of wandelbots.io and http for every other
 * host, and the API is at /api/v2 of the host.
 */
function novaApiUrl(instanceUrl: string): string {
  const withScheme = (scheme: string) =>
    /^[a-zA-Z]+:\/\//.test(instanceUrl)
      ? instanceUrl
      : `${scheme}://${instanceUrl}`
  const isCloud = new URL(withScheme("http")).host.endsWith(".wandelbots.io")
  return new URL("/api/v2", withScheme(isCloud ? "https" : "http")).href
}

/** How `loadNovaThingsWith` reads the NOVA API */
export interface NovaApiOptions {
  /** `fetch`, or a function that adds the token of the user */
  readonly fetch: FetchFunction
  /** The base URL of the NOVA API, such as "/api/v2" */
  readonly apiBaseUrl: string
  /** Only these cells. Without it, every cell of `GET /cells`. */
  readonly cells?: readonly string[]
}

/**
 * `loadNovaThings` with the `fetch` and the address of the API that it is
 * given, such as a fake `fetch` of a test
 */
export async function loadNovaThingsWith({
  fetch,
  apiBaseUrl,
  cells,
}: NovaApiOptions): Promise<LoadedNovaThings> {
  const api = apiBaseUrl.replace(/\/+$/, "")
  let requests = 0
  const getJson = async (...segments: string[]): Promise<unknown> => {
    requests++
    try {
      const path = segments.map(encodeURIComponent).join("/")
      const response = await fetch(`${api}/${path}`, JSON_REQUEST)
      if (!response.ok) return undefined
      return JSON.parse(await response.text())
    } catch {
      return undefined
    }
  }

  const names = cells ?? textsOf(await getJson("cells"))
  const loaded = await Promise.all(
    names.map(async (name) => {
      const cell = objectOf(await getJson("cells", name))
      const controllers = await Promise.all(
        listOf(cell?.controllers)
          .map(objectOf)
          .filter(
            (controller): controller is Record<string, unknown> =>
              typeof controller?.name === "string",
          )
          .map((controller) =>
            loadController(name, controller, (...segments) =>
              getJson("cells", name, "controllers", ...segments),
            ),
          ),
      )
      const description = cell?.description
      const novaCell: NovaCell = {
        name,
        ...(typeof description === "string" && description !== ""
          ? { description }
          : {}),
        // `Promise.all` gives a new list: `sort` changes no other list
        controllers: controllers.sort((a, b) =>
          a.name.localeCompare(b.name, "en", { numeric: true }),
        ),
      }
      return { cell: novaCell, apps: installedAppsOf(cell?.apps) }
    }),
  )
  return {
    cells: loaded.map(({ cell }) => cell),
    installedApps: Object.fromEntries(
      loaded.map(({ cell, apps }) => [cell.name, apps]),
    ),
    requests,
  }
}

async function loadController(
  cell: string,
  controller: Record<string, unknown>,
  getJson: (...segments: string[]) => Promise<unknown>,
): Promise<NovaController> {
  const name = controller.name as string
  const configuration = objectOf(controller.configuration)
  const description = objectOf(await getJson(name, "description"))
  const motionGroups = await Promise.all(
    textsOf(description?.connected_motion_groups).map(
      async (id): Promise<NovaMotionGroup> => {
        const group = objectOf(
          await getJson(name, "motion-groups", id, "description"),
        )
        const model = group?.motion_group_model
        const tcps = objectOf(group?.tcps) ?? {}
        return {
          id,
          ...(typeof model === "string" ? { model } : {}),
          tcps: Object.entries(tcps).map(([tcp, offset]) => {
            const tcpName = objectOf(offset)?.name
            return typeof tcpName === "string" &&
              tcpName !== "" &&
              tcpName !== tcp
              ? { id: tcp, name: tcpName }
              : { id: tcp }
          }),
        }
      },
    ),
  )
  const kind = configuration?.kind
  const ip = configuration?.controller_ip
  const manufacturer = configuration
    ? manufacturerLabel(configuration)
    : undefined
  const model = primaryMotionGroup(motionGroups)?.model
  return {
    name,
    ...(manufacturer ? { manufacturer } : {}),
    ...(model ? { model } : {}),
    ...(typeof ip === "string" && ip !== "" ? { ip } : {}),
    ...(typeof kind === "string"
      ? { isVirtual: kind === "VirtualController" }
      : {}),
    motionGroups,
  }
}

/**
 * The manufacturer of a robot controller as a row shows it, from its
 * configuration (`RobotController.configuration` of the NOVA API), as in
 * NovaDeck: "ABB", "Universal Robots"; a virtual robot controller by its
 * `manufacturer`.
 */
export function manufacturerLabel(configuration: {
  readonly kind?: unknown
  readonly manufacturer?: unknown
}): string | undefined {
  if (typeof configuration.kind !== "string") return undefined
  switch (configuration.kind.toLowerCase()) {
    case "abbcontroller":
      return "ABB"
    case "kukacontroller":
      return "KUKA"
    case "fanuccontroller":
      return "Fanuc"
    case "universalrobotscontroller":
      return "Universal Robots"
    case "yaskawacontroller":
      return "Yaskawa"
    case "staublicontroller":
      return "Stäubli"
    case "techmancontroller":
      return "Techman"
    case "virtualcontroller": {
      const manufacturer =
        typeof configuration.manufacturer === "string"
          ? configuration.manufacturer
          : undefined
      switch (manufacturer?.toLowerCase()) {
        case "abb":
          return "ABB"
        case "kuka":
          return "KUKA"
        case "fanuc":
          return "Fanuc"
        case "universalrobots":
          return "Universal Robots"
        case "yaskawa":
          return "Yaskawa"
        case "staubli":
          return "Stäubli"
        case "techman":
          return "Techman"
        default:
          return manufacturer
      }
    }
    default:
      // Future kinds of robot controllers by their kind
      return configuration.kind.replace(/Controller$/i, "")
  }
}

function installedAppsOf(apps: unknown): InstalledApp[] {
  return listOf(apps).flatMap((value) => {
    const app = objectOf(value)
    if (typeof app?.name !== "string" || app.name === "") return []
    return [
      typeof app.app_icon === "string"
        ? { name: app.name, app_icon: app.app_icon }
        : { name: app.name },
    ]
  })
}

function objectOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function textsOf(value: unknown): string[] {
  return listOf(value).filter(
    (text): text is string => typeof text === "string" && text !== "",
  )
}

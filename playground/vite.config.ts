import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { resolve } from "node:path"
import { defineConfig, type Plugin, type ProxyOptions } from "vite"
import svgr from "vite-plugin-svgr"
import { novaInstance } from "../e2e/novaInstance"
import { NOVA_SYSTEM_APPS } from "../src/search/apps/novaApps"

// The playground: a small app that shows the parts of the library with a
// real NOVA instance. It is never part of the npm package.
//
//   pnpm playground           dev server on http://localhost:5180
//   pnpm playground:build     builds into playground/dist
//   pnpm playground:preview   serves the build on http://localhost:4180
//
// The NOVA instance comes from the same values as the e2e tests (see
// e2e/novaInstance.ts): NOVA_INSTANCE_URL and NOVA_ACCESS_TOKEN, else
// WANDELAPI_BASE_URL from .env.local. CELL_ID selects the cell (default
// "cell"). Vite reads them when it starts.
//
// The access token is written into the code that the browser loads, also in
// the built files. Never publish or upload the built playground.
//
// The browser calls the instance through the dev or preview server: it
// forwards /api, also the websockets, to the instance. A cloud instance does
// not allow requests from another origin (CORS), and the browser talks only
// to localhost, as an app on an instance talks only to its instance. When
// the browser closes a websocket, the server can log "Error: write EPIPE":
// this is harmless.
//
// The server also forwards the addresses of the NOVA apps (see novaProxy):
// the page Search reads their search indexes and opens them, and the
// instance sends no CORS headers for the files of its apps.

const repoRoot = resolve(import.meta.dirname, "..")
const instance = novaInstance()
const cellId = process.env.CELL_ID || "cell"

export default defineConfig({
  root: import.meta.dirname,
  define: {
    "import.meta.env.NOVA_INSTANCE_URL": JSON.stringify(instance.url ?? ""),
    "import.meta.env.NOVA_ACCESS_TOKEN": JSON.stringify(
      instance.accessToken ?? "",
    ),
    "import.meta.env.NOVA_CELL_ID": JSON.stringify(cellId),
  },
  resolve: {
    // The playground uses the library like an app, but from src/, so that a
    // change in src/ shows at once
    alias: [
      {
        find: /^@wandelbots\/wandelbots-js-react-components$/,
        replacement: resolve(repoRoot, "src/index.ts"),
      },
      {
        find: /^@wandelbots\/wandelbots-js-react-components\/search$/,
        replacement: resolve(repoRoot, "src/search/index.ts"),
      },
    ],
  },
  plugins: [
    react(),
    // The Tailwind classes of the library (src/) and of the playground, from
    // src/styles.css and playground/src/playground.css: a new class in src/
    // works at once
    tailwindcss(),
    // The same SVG imports as the library build (vite.config.ts)
    svgr({
      svgrOptions: {
        exportType: "default",
        ref: true,
        svgo: false,
        titleProp: true,
      },
      include: "**/*.svg",
    }),
    forwardToInstance(),
  ],
  server: { port: 5180 },
  preview: { port: 4180, strictPort: true },
  build: {
    outDir: "dist",
    // A developer tool on localhost: one large bundle is no problem
    chunkSizeWarningLimit: 4000,
  },
})

/**
 * The forwarding of novaProxy for the dev server and the preview server. An
 * async `config` hook: it reads the cells of the instance when Vite starts.
 */
function forwardToInstance(): Plugin {
  return {
    name: "forward-to-nova-instance",
    apply: "serve",
    async config() {
      if (!instance.url) return
      const proxy = await novaProxy(instance.url, instance.accessToken)
      return { server: { proxy }, preview: { proxy } }
    },
  }
}

/**
 * Forwards /api (also its websockets) and the addresses of the NOVA apps to
 * the instance: the system apps (Settings, App Store, Documentation), the
 * apps of each cell (/<cell>/...), the icons of NOVA's own apps, and the
 * files of NovaDeck, which serves Settings, App Store and Signals.
 */
async function novaProxy(
  target: string,
  accessToken: string | undefined,
): Promise<Record<string, ProxyOptions>> {
  const forward = { target, changeOrigin: true }
  // The browser sends its own token to /api. The files of the apps come
  // without it: a cloud instance can need the token for them too.
  const forwardApp = accessToken
    ? { ...forward, headers: { Authorization: `Bearer ${accessToken}` } }
    : forward
  const appPaths = [
    // The NOVA API is at /api already
    ...NOVA_SYSTEM_APPS.map(({ path }) => path).filter(
      (path) => !path.startsWith("/api/"),
    ),
    ...(await cellsOf(target, accessToken)).map(
      (cell) => `/${encodeURIComponent(cell)}`,
    ),
    "/img/app_icons",
    "/_next",
  ]
  return {
    "/api": { ...forward, ws: true },
    // The path itself, and every address below it: not /cell2 for /cell
    ...Object.fromEntries(
      appPaths.map((path) => [`^${escapeRegExp(path)}(/|\\?|$)`, forwardApp]),
    ),
  }
}

/** Addresses of the playground itself, which are no cell */
const PLAYGROUND_PATHS = new Set(["src", "node_modules", "assets"])

/**
 * The cell of CELL_ID and the cells of the instance, read once when Vite
 * starts: a cell that is added later needs a restart of the server.
 */
async function cellsOf(
  target: string,
  accessToken: string | undefined,
): Promise<string[]> {
  let cells: unknown = []
  try {
    const response = await fetch(new URL("/api/v2/cells", target), {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      signal: AbortSignal.timeout(5000),
    })
    if (response.ok) {
      cells = await response.json()
    } else {
      console.warn(
        `The cells of ${target} could not be read (HTTP ${response.status}): only the cell "${cellId}" is forwarded.`,
      )
    }
  } catch (error) {
    console.warn(
      `The cells of ${target} could not be read: only the cell "${cellId}" is forwarded.`,
      error,
    )
  }
  const names = Array.isArray(cells)
    ? cells.filter((cell): cell is string => typeof cell === "string")
    : []
  return [...new Set([cellId, ...names])].filter(
    (cell) => !PLAYGROUND_PATHS.has(cell),
  )
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

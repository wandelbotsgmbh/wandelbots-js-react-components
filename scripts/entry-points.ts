import { resolve } from "node:path"

const repoRoot = resolve(import.meta.dirname, "..")

// Aggregate entry points that each get their own bundle AND a dedicated
// API report. These are the "public" surfaces of the library.
const aggregateEntries: Record<string, string> = {
  index: resolve(repoRoot, "src/index.ts"),
  core: resolve(repoRoot, "src/core.ts"),
  "3d": resolve(repoRoot, "src/3d.ts"),
  // Only this entry loads the optional peer nats.ws
  nats: resolve(repoRoot, "src/nats.ts"),
  // The library without React: loads no React, no MUI and no three.js
  session: resolve(repoRoot, "src/session.ts"),
}

// Explicit allowlist of MUI-style per-component entries. Each entry lives
// in its own directory under `src/` with an `index.ts` barrel, and is
// exposed to consumers at the bare subpath `@wandelbots/.../<Name>`
// (matching e.g. `@mui/material/Button`). New components should migrate
// into this list one at a time rather than being auto-globbed, so the
// public API surface stays deliberate.
export const componentNames = [
  "SafetyBar",
  "JoggingGizmo",
  "JoggingButtons",
  "JoggingJointSlider",
  "RobotControlPanel",
  "RobotControl",
  "CurrentPoseBar",
  "CurrentPose",
  "RobotScene",
  "RobotView",
  "RobotHeader",
] as const

// Entries of a feature with many exports and no default export, such as the
// system search. Each lives in its own directory under `src/` with an
// `index.ts`, is exposed at `@wandelbots/.../<name>` and is built like a
// component entry. It is not in the aggregates.
export const folderEntryNames = ["search"] as const

// Public API entry names (used by api-extractor, consumer tests, and the
// generated package.json exports wildcard).
export const publicEntryNames: readonly string[] = [
  ...Object.keys(aggregateEntries),
  ...componentNames,
  ...folderEntryNames,
]

// Vite entry map. Aggregate entries emit as `dist/<name>.js`; component
// and folder entries emit as `dist/<name>/index.js` so that both the bundled
// JS and tsc's generated `dist/<name>/index.d.ts` live under the same folder
// (matching MUI's on-disk layout).
export const entry: Record<string, string> = {
  ...aggregateEntries,
  ...Object.fromEntries(
    [...componentNames, ...folderEntryNames].map((name) => [
      `${name}/index`,
      resolve(repoRoot, `src/${name}/index.ts`),
    ]),
  ),
}

// Relative path from dist/ to the emitted declaration file for a public
// entry name.
export function dtsRelPathFor(entryName: string): string {
  return entryName in aggregateEntries
    ? `${entryName}.d.ts`
    : `${entryName}/index.d.ts`
}

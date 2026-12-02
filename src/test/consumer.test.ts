/**
 * Consumer import tests.
 *
 * These tests run against the built dist/ output, exercising the package's
 * `exports` map the same way a real downstream consumer would. They check:
 *
 *   1. Every public subpath resolves via Node's `exports` resolver to a file
 *      that actually exists on disk (ESM, CJS, and .d.ts).
 *   2. The wildcard subpath export lets consumers deep-import any module
 *      under src/ (including folder-based ones like SafetyBar that have an
 *      index barrel).
 *   3. Named exports remain importable AND the MUI-style default export is
 *      also available and identical to the named one for primary components.
 *   4. The system search `/search` and the JSON schema of its search index
 *      (an explicit export of package.json).
 *
 * Run via `pnpm test:consumer` (which builds first) or as part of
 * `pnpm test:unit:run` once dist/ exists.
 */
import { execFileSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const distDir = resolve(repoRoot, "dist")
const pkgName = "@wandelbots/wandelbots-js-react-components"
const tscPath = createRequire(import.meta.url).resolve("typescript/bin/tsc")

// Create a scratch directory outside the repo with a node_modules symlink
// pointing at the repo, so the Node resolver treats us as if we were
// installed as a dependency.
const sandbox = resolve(repoRoot, ".tmp-consumer-test")
const sandboxReq = createRequire(resolve(sandbox, "consumer.cjs"))
// A tiny .mjs helper that prints the ESM resolution of `process.argv[2]`.
// We invoke it as a child Node process because Vite's SSR runtime (used by
// vitest) strips `import.meta.resolve`, and we specifically want to verify
// Node's own resolver honours our `exports` map.
const esmResolverScript = resolve(sandbox, "resolve-esm.mjs")

beforeAll(() => {
  if (!existsSync(distDir)) {
    throw new Error(
      "dist/ not found. Run `pnpm build` before running the consumer tests.",
    )
  }
  rmSync(sandbox, { recursive: true, force: true })
  mkdirSync(resolve(sandbox, "node_modules/@wandelbots"), { recursive: true })
  symlinkSync(repoRoot, resolve(sandbox, "node_modules", pkgName), "dir")
  writeFileSync(
    esmResolverScript,
    'import { fileURLToPath } from "node:url"\n' +
      "process.stdout.write(fileURLToPath(import.meta.resolve(process.argv[2])))\n",
  )
})

afterAll(() => {
  rmSync(sandbox, { recursive: true, force: true })
})

function resolveEsm(spec: string): string {
  return execFileSync(process.execPath, [esmResolverScript, spec], {
    encoding: "utf8",
    cwd: sandbox,
  })
}

function resolveCjs(spec: string): string {
  return sandboxReq.resolve(spec)
}

// The exports map doesn't advertise a `types` condition, but TypeScript's
// resolver uses the same path with a `.d.ts` extension. Probe the ESM path
// and swap the extension.
function typesFor(esmPath: string): string {
  return esmPath.replace(/\.js$/, ".d.ts")
}

describe("package exports — aggregate entries", () => {
  const entries = [
    { spec: pkgName, esm: "dist/index.js", cjs: "dist/index.cjs" },
    { spec: `${pkgName}/core`, esm: "dist/core.js", cjs: "dist/core.cjs" },
    { spec: `${pkgName}/3d`, esm: "dist/3d.js", cjs: "dist/3d.cjs" },
  ]

  it.each(entries)("$spec resolves ESM, CJS, and types", ({
    spec,
    esm,
    cjs,
  }) => {
    const esmPath = resolveEsm(spec)
    const cjsPath = resolveCjs(spec)
    expect(esmPath).toBe(resolve(repoRoot, esm))
    expect(cjsPath).toBe(resolve(repoRoot, cjs))
    expect(existsSync(esmPath)).toBe(true)
    expect(existsSync(cjsPath)).toBe(true)
    expect(existsSync(typesFor(esmPath))).toBe(true)
  })
})

describe("theme augmentation declarations", () => {
  it.each([
    pkgName,
    `${pkgName}/core`,
  ])("%s exposes the upstream MUI extensions", (spec) => {
    const fixture = resolve(sandbox, "theme-consumer.ts")
    writeFileSync(
      fixture,
      'import type { Theme } from "@mui/material/styles"\n' +
        `import { JoggingPanel } from ${JSON.stringify(spec)}\n` +
        "const panel: unknown = JoggingPanel\n" +
        "declare const theme: Theme\n" +
        "const elevation: string | undefined = theme.palette.backgroundPaperElevation?.[2]\n" +
        "const tonal: string | undefined = theme.paletteExt?.secondary?.tonal\n" +
        "const tertiary: string = theme.palette.tertiary.main\n",
    )
    execFileSync(
      process.execPath,
      [
        tscPath,
        fixture,
        "--target",
        "es2020",
        "--module",
        "preserve",
        "--moduleResolution",
        "bundler",
        "--jsx",
        "react-jsx",
        "--strict",
        "--skipLibCheck",
        "--noEmit",
      ],
      { cwd: sandbox, encoding: "utf8", stdio: "pipe" },
    )
  }, 120_000)
})

describe("package exports — deep component imports", () => {
  // Explicit MUI-style entries. Each public component lives in its own
  // directory under `src/` with an `index.ts` barrel and is exposed at
  // `@wandelbots/.../<Name>` (matching `@mui/material/Button`). The set
  // is deliberately small — see scripts/entry-points.ts.
  const specs = ["SafetyBar"]

  it.each(specs)("%s resolves ESM, CJS, and types", (sub) => {
    const spec = `${pkgName}/${sub}`
    const esmPath = resolveEsm(spec)
    const cjsPath = resolveCjs(spec)
    expect(esmPath).toMatch(/\.js$/)
    expect(cjsPath).toMatch(/\.cjs$/)
    expect(existsSync(esmPath)).toBe(true)
    expect(existsSync(cjsPath)).toBe(true)
    expect(existsSync(typesFor(esmPath))).toBe(true)
  })
})

describe("MUI-style default + named exports", () => {
  // These modules are the primary public "one-component-per-file" entries
  // that downstream apps will import directly. Each must expose both a
  // named export (preserving the existing API) and a matching `default`
  // export (the MUI-style convention).
  const cases = [{ sub: "SafetyBar", name: "SafetyBar" }]

  it.each(cases)("$sub exposes $name as both named and default", async ({
    sub,
    name,
  }) => {
    const mod = (await import(`${pkgName}/${sub}`)) as Record<string, unknown>
    expect(mod[name], `missing named export ${name}`).toBeDefined()
    expect(mod.default, "missing default export").toBeDefined()
    expect(mod.default).toBe(mod[name])
  })
})

/** What `/search` must not import (AGENTS.md): MobX and three.js */
const NOT_IN_SEARCH =
  /^(mobx|mobx-react-lite|three|three-stdlib)(\/|$)|^@react-three\//

/**
 * The packages that a built file imports, with the files of the package that
 * it imports (its chunks): `import … from`, `export … from`, `import(…)` and
 * `require(…)`. A package by its name: `@mui/material` for
 * `@mui/material/Box`.
 */
function packagesImportedBy(file: string): string[] {
  const packages = new Set<string>()
  const files = [file]
  for (let index = 0; index < files.length; index++) {
    const path = files[index] as string
    const code = readFileSync(path, "utf8")
    const imports = [
      ...code.matchAll(/^\s*(?:import|export)\b[^"'`;]*?["']([^"']+)["']/gm),
      ...code.matchAll(/\b(?:import|require)\(\s*["']([^"']+)["']\s*\)/g),
    ].map((match) => match[1] as string)
    for (const name of imports) {
      if (name.startsWith(".")) {
        const imported = resolve(dirname(path), name)
        if (!files.includes(imported)) files.push(imported)
      } else {
        const parts = name.split("/")
        packages.add(
          name.startsWith("@")
            ? parts.slice(0, 2).join("/")
            : (parts[0] as string),
        )
      }
    }
  }
  return [...packages].sort()
}

describe("package exports — the system search", () => {
  // A folder entry (see scripts/entry-points.ts), not in `.` and not in
  // `/core`
  it("/search resolves ESM, CJS, and types", () => {
    const spec = `${pkgName}/search`
    const esmPath = resolveEsm(spec)
    const cjsPath = resolveCjs(spec)
    expect(esmPath).toBe(resolve(repoRoot, "dist/search/index.js"))
    expect(cjsPath).toBe(resolve(repoRoot, "dist/search/index.cjs"))
    expect(existsSync(esmPath)).toBe(true)
    expect(existsSync(cjsPath)).toBe(true)
    expect(existsSync(typesFor(esmPath))).toBe(true)
  })

  it("/search has NovaSearchField and checkSearchIndex in Node's strict ESM", () => {
    const output = execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const search = await import(${JSON.stringify(`${pkgName}/search`)})\n` +
          "console.log(typeof search.NovaSearchField, typeof search.checkSearchIndex)",
      ],
      { cwd: sandbox, stdio: "pipe", encoding: "utf8" },
    ).trim()
    expect(output).toBe("function function")
  })

  it.each([
    "dist/search/index.js",
    "dist/search/index.cjs",
  ])("%s and the chunks that it loads import no MobX and no three.js", (file) => {
    const packages = packagesImportedBy(resolve(repoRoot, file))
    expect(packages.filter((name) => NOT_IN_SEARCH.test(name))).toEqual([])
    // The reading of the imports works: React and MUI are there
    expect(packages).toEqual(expect.arrayContaining(["react", "@mui/material"]))
  })

  it("finds MobX in /core with the same reading", () => {
    expect(packagesImportedBy(resolve(repoRoot, "dist/core.js"))).toContain(
      "mobx",
    )
  })

  it("the format of the search index resolves to its JSON schema", () => {
    const spec = `${pkgName}/search-index.v1.schema.json`
    const schemaPath = resolve(repoRoot, "dist/search-index.v1.schema.json")
    expect(resolveEsm(spec)).toBe(schemaPath)
    expect(resolveCjs(spec)).toBe(schemaPath)
    const schema = JSON.parse(readFileSync(schemaPath, "utf8"))
    expect(schema.$id).toBe("urn:wandelbots:nova:search-index:v1")
  })
})

describe("aggregate barrel preserves named exports", () => {
  it("3d entry exports JointLimitGizmo", async () => {
    const threeD = await import(`${pkgName}/3d`)
    expect(typeof threeD.JointLimitGizmo).toBe("function")
  }, 120_000)

  // Vite transforms the full `core` aggregate on first import, which can
  // take several seconds when the test worker is busy. Use a generous
  // timeout so this doesn't flake on slower CI machines.
  it("@wandelbots/.../core re-exports the same symbols as the deep imports", async () => {
    const core = await import(`${pkgName}/core`)
    const deep = await import(`${pkgName}/SafetyBar`)
    expect(core.SafetyBar).toBe(deep.SafetyBar)
  }, 30_000)
})

describe("CJS interop", () => {
  it("require() returns the same symbols as import", async () => {
    const esm = (await import(`${pkgName}/SafetyBar`)) as Record<
      string,
      unknown
    >
    const cjs = sandboxReq(`${pkgName}/SafetyBar`) as Record<string, unknown>
    expect(cjs.default).toBe(cjs.SafetyBar)
    // Both resolvers must reach a real, loadable module (the identities
    // naturally differ between ESM/CJS, so we compare by exported keys).
    expect(Object.keys(cjs).sort()).toEqual(Object.keys(esm).sort())
  })

  // Regression test: Vitest's `await import()` goes through Vite's lenient
  // resolver, which happily accepts extensionless ESM specifiers like
  // `lodash-es/throttle`. Real downstream consumers hit Node's strict ESM
  // resolver, which requires `.js`. Spawn a real Node process so the whole
  // dependency graph (including transitive imports from dist/) is exercised
  // under strict resolution.
  it.each([
    "SafetyBar",
  ])("Node strict ESM can import %s and its transitive deps", (sub) => {
    // Redirect stderr to stdout so the assertion message surfaces any
    // "Cannot find module" errors from the child process.
    execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `await import(${JSON.stringify(`${pkgName}/${sub}`)})`,
      ],
      { cwd: sandbox, stdio: "pipe", encoding: "utf8" },
    )
  })

  it('Node can load the CJS output under `"type": "module"`', () => {
    // Sanity check that `.cjs` extension was emitted (not `.cjs.js`) so
    // that Node's CJS loader accepts it despite the package being ESM.
    const output = execFileSync(
      process.execPath,
      [
        "-e",
        "const m = require(process.argv[1]); " +
          "console.log(typeof m.SafetyBar);",
        resolve(repoRoot, "dist/SafetyBar/index.cjs"),
      ],
      { encoding: "utf8" },
    ).trim()
    expect(output).toBe("function")
  })
})

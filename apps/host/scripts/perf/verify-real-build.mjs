#!/usr/bin/env node
// Builds both deployment modes and proves the real-backend build excludes the
// mock backend, and that the federated build keeps its sharing contract:
//
//   1. mock build (no VITE_API_URL) — the artifact `pnpm perf` audits. It must
//      contain the dynamic MSW chunk and must not preload it. Its entry chunk
//      must be app code only and under 150 kB, no emitted chunk may exceed
//      500 kB, the initial closure must stay free of route-only packages, and
//      no module may be emitted into two chunks (a duplicate instance).
//   2. real-backend build (VITE_API_URL set) into the gitignored `dist/real`.
//      It must contain no MSW worker/handlers chunk, no MSW runtime code in
//      any emitted script, and no preload/modulepreload reference to one.
//
// Module Federation owns chunking on Vite 8 (see ADR-0017 and ADR-0028), so
// the old `vendor-react`/`vendor-router`/`vendor-i18n` family assertions no
// longer describe the graph: the plugin moves shared modules into
// `__loadShare__`/`__prebuild__` chunks. The replacement checks the intended
// sharing instead: the Host and every built Remote manifest declare the
// contract's shared singletons, at one version, exactly once; the Remotes
// declare no remotes of their own; and the Host's chunk graph carries no
// duplicated module id.
//
// Vite-only builds are enough here: `pnpm typecheck` is a separate CI gate and
// this script asserts emitted assets. The outDir is gitignored so Tailwind's
// source scanner never sees it as a source tree.

import {
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

import { build } from "vite"

import {
  FORBIDDEN_IN_INITIAL,
  isNodeModule,
  packageNameOf,
} from "./vendor-groups.mjs"

const APP_DIR = fileURLToPath(new URL("../..", import.meta.url))
const REPO_ROOT = fileURLToPath(new URL("../../../..", import.meta.url))
const CONTRACT_SOURCE = join(
  REPO_ROOT,
  "packages/remote-contract/src/index.ts"
)
const MOCK_OUT_DIR = "dist"
const REAL_OUT_DIR = "dist/real"
const REAL_API_URL = "http://example.test/api"

const MSW_NAME = /msw|mock-worker|data-handlers/i
const MSW_MARKERS = [
  "mockServiceWorker",
  "setupWorker",
  "@mswjs/interceptors",
  "msw/browser",
  "dataHandlers",
]

/**
 * Federation runtime assets the plugin injects into `index.html` outside the
 * Vite manifest: the HTML bootstrap, host init, the same-origin local
 * container, and the local shared import map. They are allowed preloads; a
 * *route* chunk outside the static closure is still a leak.
 */
const MF_RUNTIME_ASSET =
  /^(?:assets\/(?:mf-entry-bootstrap-.+|hostInit-.+|pendingShares-.+|_virtual_mf-localSharedImportMap_.+)|remoteEntry\.js)$/

/** Manifest entries that describe a mock-worker chunk (mock build only). */
export function findMswManifestEntries(manifest) {
  return Object.entries(manifest)
    .filter(([key, entry]) =>
      MSW_NAME.test(
        `${key} ${entry?.file ?? ""} ${entry?.name ?? ""} ${entry?.src ?? ""}`
      )
    )
    .map(([key]) => key)
    .sort()
}

/** MSW runtime markers present in an emitted script. */
export function findMswMarkersInSource(source) {
  return MSW_MARKERS.filter((marker) => source.includes(marker))
}

/** Script/link hrefs in index.html that point at a mock-worker asset. */
export function findMswReferencesInHtml(html) {
  const references = []
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    const href = match[1]
    if (MSW_NAME.test(href)) references.push(href.split("/").pop())
  }
  return references
}

export const CHUNK_SIZE_LIMIT = 500_000
export const ENTRY_SIZE_LIMIT = 150_000

function assertNoProblems(title, problems) {
  if (problems.length) {
    throw new Error(`${title}:\n- ${problems.join("\n- ")}`)
  }
}

/** Problem message for an emitted chunk absent from the size map. */
function missingSizeProblem(file) {
  return `${file} has no recorded size`
}

/** Emitted JS chunks above the per-chunk byte limit, largest first. */
export function findOversizedChunks(chunkSizes, limit = CHUNK_SIZE_LIMIT) {
  return Object.entries(chunkSizes)
    .filter(([, bytes]) => Number.isFinite(bytes) && bytes > limit)
    .map(([file, bytes]) => ({ file, bytes }))
    .sort((a, b) => b.bytes - a.bytes || a.file.localeCompare(b.file))
}

/** The chunk `index.html` loads, with the modules recorded in `report`. */
export function findEntryChunk(manifest, report) {
  const file = manifest?.["index.html"]?.file
  if (!file) return null
  return { file, modules: report?.[file] ?? [] }
}

/** Module ids that resolve into `node_modules`. */
export function findVendorModules(modules) {
  return modules.filter(isNodeModule).sort()
}

/**
 * The shared package's components barrel. Entry-chunk code (the route
 * skeletons) must import its modules through dedicated subpaths; importing
 * the barrel pulls every shared component into the initial closure (ADR-0017).
 */
export const SHARED_COMPONENTS_INDEX_SUFFIX =
  "/packages/shared-lib/src/components/index.ts"

/** True when `moduleId` is the `@workspace/shared-lib/components` barrel. */
export function isSharedComponentsIndex(moduleId) {
  return moduleId
    .replaceAll("\\", "/")
    .endsWith(SHARED_COMPONENTS_INDEX_SUFFIX)
}

/** Chunk files reachable through static `imports` from `index.html`. */
export function initialClosure(manifest) {
  const visited = new Set()
  const files = new Set()

  const visit = (key) => {
    if (visited.has(key)) return
    visited.add(key)

    const entry = manifest?.[key]
    if (!entry) return
    if (entry.file) files.add(entry.file)
    for (const dependency of entry.imports ?? []) visit(dependency)
  }

  visit("index.html")
  return files
}

/** JS URLs referenced by `index.html`, normalized without the leading slash. */
export function findReferencedScripts(html) {
  const scripts = []
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.js)["']/g)) {
    scripts.push(match[1].replace(/^\//, ""))
  }
  return [...new Set(scripts)].sort()
}

/**
 * Throws if a route-only package leaks into a chunk the entry loads, or if
 * `index.html` preloads a route chunk outside the static import closure. The
 * federation plugin's own bootstrap assets are exempt from the second check.
 */
export function assertInitialClosure({ manifest, html, report }) {
  const closure = initialClosure(manifest)
  const referenced = new Set(findReferencedScripts(html))
  const problems = []

  for (const file of [...closure].sort()) {
    for (const moduleId of report[file] ?? []) {
      if (isSharedComponentsIndex(moduleId)) {
        problems.push(
          `${file} in the initial closure carries the shared components index; import the page frame through its dedicated subpath`
        )
      }
      const name = packageNameOf(moduleId)
      if (name && FORBIDDEN_IN_INITIAL.includes(name)) {
        problems.push(`${file} in the initial closure carries ${name}`)
      }
    }
    if (!referenced.has(file)) {
      problems.push(
        `initial-closure chunk ${file} has no preload; it would load as a waterfall`
      )
    }
  }

  for (const file of referenced) {
    if (!closure.has(file) && !MF_RUNTIME_ASSET.test(file)) {
      problems.push(
        `index.html references ${file}, which is outside the initial closure`
      )
    }
  }

  assertNoProblems("Initial closure assertion failed", problems)
}

/**
 * Reads the contract's `SHARED_DEPENDENCIES` keys. The contract is TypeScript
 * source with no runtime export of its type-level slices, so it is parsed
 * rather than imported; this keeps the verifier's expected list from drifting
 * from the single source of truth.
 */
export function sharedNamesFromSource(source) {
  const typescript = createRequire(import.meta.url)("typescript")
  const sourceFile = typescript.createSourceFile(
    CONTRACT_SOURCE,
    source,
    typescript.ScriptTarget.Latest,
    true
  )

  for (const statement of sourceFile.statements) {
    if (!typescript.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      if (!typescript.isIdentifier(declaration.name)) continue
      if (declaration.name.text !== "SHARED_DEPENDENCIES") continue

      let initializer = declaration.initializer
      while (
        initializer &&
        (typescript.isSatisfiesExpression(initializer) ||
          typescript.isAsExpression(initializer) ||
          typescript.isParenthesizedExpression(initializer))
      ) {
        initializer = initializer.expression
      }
      if (!initializer || !typescript.isObjectLiteralExpression(initializer))
        continue

      return initializer.properties
        .filter(typescript.isPropertyAssignment)
        .filter(
          (property) =>
            typescript.isIdentifier(property.name) ||
            typescript.isStringLiteralLike(property.name)
        )
        .map((property) => property.name.text)
    }
  }

  throw new Error(
    `Could not read SHARED_DEPENDENCIES from ${CONTRACT_SOURCE}; expected an object literal.`
  )
}

function readContractSharedNames() {
  return sharedNamesFromSource(readFileSync(CONTRACT_SOURCE, "utf8"))
}

/** Module ids emitted into more than one chunk, sorted by module id. */
export function findDuplicateModules(report) {
  const filesByModule = new Map()
  for (const [file, modules] of Object.entries(report)) {
    for (const moduleId of modules) {
      const files = filesByModule.get(moduleId) ?? []
      files.push(file)
      filesByModule.set(moduleId, files)
    }
  }

  return [...filesByModule.entries()]
    .filter(([, files]) => files.length > 1)
    .map(([moduleId, files]) => ({ module: moduleId, files: [...files].sort() }))
    .sort((a, b) => a.module.localeCompare(b.module))
}

/**
 * Throws if an emitted module id appears in two chunks. In a federated build
 * that is the artifact signature of a duplicated framework instance: the
 * same React/Refine module shipped twice instead of resolved through one
 * shared singleton.
 */
export function assertNoDuplicateModules(report) {
  const duplicates = findDuplicateModules(report)
  assertNoProblems(
    "Duplicate module assertion failed",
    duplicates.map(
      (duplicate) =>
        `${duplicate.module} is duplicated across chunks (${duplicate.files.join(", ")})`
    )
  )
}

/**
 * Shared subpaths the plugin materialises from the `react`/`react-dom` roots.
 * They are not in `SHARED_DEPENDENCIES` (a `react-dom/` prefix would collapse
 * to `react-dom`), so the build gate asserts them directly: `react-dom/client`
 * being a singleton is what prevents a second renderer.
 */
export const MATERIALIZED_SHARED_DEPENDENCIES = [
  "react/jsx-runtime",
  "react-dom/client",
]

/**
 * Discovers the Remote apps under `apps/`: every workspace app that depends on
 * `@module-federation/vite` except the Host. Adding a Remote therefore does
 * not require editing this verifier.
 */
export function discoverRemoteApps(repoRoot = REPO_ROOT) {
  const appsDir = join(repoRoot, "apps")
  return readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => {
      const packagePath = join(appsDir, name, "package.json")
      if (!existsSync(packagePath)) return false
      const manifest = JSON.parse(readFileSync(packagePath, "utf8"))
      if (manifest.name === "host") return false
      const dependencies = {
        ...manifest.dependencies,
        ...manifest.devDependencies,
      }
      return Boolean(dependencies["@module-federation/vite"])
    })
    .sort()
}

/**
 * Throws unless every app manifest declares the contract's shared
 * dependencies exactly once as singletons at a single version, materialises
 * the React subpaths as singletons, and no Remote declares remotes of its own.
 */
export function assertSharedSingletons(
  apps,
  sharedNames,
  materializedNames = MATERIALIZED_SHARED_DEPENDENCIES
) {
  const problems = []
  const versionsByName = new Map()

  const record = (app, name, entry) => {
    const versions = versionsByName.get(name) ?? new Map()
    versions.set(app, entry.version)
    versionsByName.set(name, versions)
  }

  for (const { app, manifest } of apps) {
    const shared = manifest?.shared ?? []

    for (const name of sharedNames) {
      const matches = shared.filter((entry) => entry?.name === name)
      if (matches.length === 0) {
        problems.push(
          `${app}: shared dependency "${name}" is not declared`
        )
      } else if (matches.length > 1) {
        problems.push(
          `${app}: shared dependency "${name}" is declared ${matches.length} times (duplicate instance)`
        )
      } else {
        const [entry] = matches
        if (!entry.singleton) {
          problems.push(
            `${app}: shared dependency "${name}" is not a singleton`
          )
        }
        record(app, name, entry)
      }
    }

    // The plugin materialises these from the React roots; they must still be
    // declared once and singleton, or the client entry/renderer can duplicate.
    for (const name of materializedNames) {
      const matches = shared.filter((entry) => entry?.name === name)
      if (matches.length === 0) {
        problems.push(
          `${app}: materialised shared dependency "${name}" is not declared; ` +
            "the plugin should derive it from the react/react-dom roots"
        )
      } else if (matches.length > 1) {
        problems.push(
          `${app}: materialised shared dependency "${name}" is declared ${matches.length} times (duplicate instance)`
        )
      } else {
        const [entry] = matches
        if (!entry.singleton) {
          problems.push(
            `${app}: materialised shared dependency "${name}" is not a singleton`
          )
        }
        record(app, name, entry)
      }
    }

    // Plugin-materialized subpaths (`react/jsx-runtime`, `react-dom/client`)
    // are not in the contract but must obey the same singleton rule.
    for (const entry of shared) {
      if (!entry?.singleton) {
        problems.push(
          `${app}: shared dependency "${entry?.name ?? "<unnamed>"}" is not a singleton`
        )
      }
    }

    if (app !== "host" && (manifest?.remotes ?? []).length > 0) {
      problems.push(
        `Remote "${app}" declares remotes; a Remote must not fetch another container`
      )
    }
  }

  for (const [name, versions] of versionsByName) {
    if (new Set(versions.values()).size > 1) {
      problems.push(
        `shared dependency "${name}" has version skew across apps: ${[...versions]
          .map(([app, version]) => `${app}=${version}`)
          .join(", ")}`
      )
    }
  }

  assertNoProblems("Shared singleton assertion failed", problems)
}

/**
 * Throws unless the build has no oversized chunk, no duplicated module, the
 * entry chunk is app code only and under its ceiling.
 */
export function assertChunkBoundaries({ manifest, report, sizes }) {
  const problems = []

  for (const chunk of findOversizedChunks(sizes)) {
    problems.push(
      `${chunk.file} is ${chunk.bytes} B, above the ${CHUNK_SIZE_LIMIT} B chunk limit`
    )
  }

  const entry = findEntryChunk(manifest, report)
  if (!entry) {
    problems.push("manifest has no index.html entry chunk")
  } else {
    const vendorModules = findVendorModules(entry.modules)
    if (vendorModules.length) {
      problems.push(
        `entry chunk ${entry.file} contains ${vendorModules.length} node_modules module(s), e.g. ${vendorModules[0]}`
      )
    }

    const bytes = sizes[entry.file]
    if (!Number.isFinite(bytes)) {
      problems.push(missingSizeProblem(entry.file))
    } else if (bytes >= ENTRY_SIZE_LIMIT) {
      problems.push(
        `entry chunk ${entry.file} is ${bytes} B, at or above the ${ENTRY_SIZE_LIMIT} B app-code ceiling`
      )
    }
  }

  const duplicates = findDuplicateModules(report)
  for (const duplicate of duplicates) {
    problems.push(
      `${duplicate.module} is duplicated across chunks (${duplicate.files.join(", ")})`
    )
  }

  assertNoProblems("Chunk boundary assertion failed", problems)
}

function readManifest(outDir) {
  const path = join(APP_DIR, outDir, ".vite", "manifest.json")
  if (!existsSync(path)) {
    throw new Error(`Missing ${path}; the ${outDir} build did not run`)
  }
  return JSON.parse(readFileSync(path, "utf8"))
}

function readHtml(outDir) {
  return readFileSync(join(APP_DIR, outDir, "index.html"), "utf8")
}

function readChunkReport(outDir) {
  const path = join(APP_DIR, outDir, ".vite", "chunk-report.json")
  if (!existsSync(path)) {
    throw new Error(
      `Missing ${path}; the ${outDir} build did not emit a chunk report`
    )
  }
  return JSON.parse(readFileSync(path, "utf8"))
}

function readChunkSizes(outDir) {
  const assetsDir = join(APP_DIR, outDir, "assets")
  return Object.fromEntries(
    readdirSync(assetsDir)
      .filter((file) => file.endsWith(".js"))
      .map((file) => [
        `assets/${file}`,
        statSync(join(assetsDir, file)).size,
      ])
  )
}

function scanScripts(outDir) {
  const assetsDir = join(APP_DIR, outDir, "assets")
  return readdirSync(assetsDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => ({
      file,
      markers: findMswMarkersInSource(
        readFileSync(join(assetsDir, file), "utf8")
      ),
    }))
    .filter((result) => result.markers.length > 0)
}

/** Throws unless the mock build has and the real build lacks the mock backend. */
export function assertBuilds({
  mockManifest,
  mockHtml,
  mockScripts,
  realManifest,
  realHtml,
  realScripts,
}) {
  const mockEntries = findMswManifestEntries(mockManifest)
  if (!mockEntries.length) {
    throw new Error(
      "Mock build has no MSW chunk in the manifest; the real-build check would be vacuous."
    )
  }

  const mockPreloads = findMswReferencesInHtml(mockHtml)
  if (mockPreloads.length) {
    throw new Error(
      `Mock build preloads the MSW chunk (${mockPreloads.join(", ")}); it must stay request-time only.`
    )
  }

  if (
    !mockScripts.some((script) => script.markers.includes("mockServiceWorker"))
  ) {
    throw new Error(
      "Mock build has no emitted script with MSW runtime code; the real-build check would be vacuous."
    )
  }

  const realEntries = findMswManifestEntries(realManifest)
  if (realEntries.length) {
    throw new Error(
      `Real-backend build emitted MSW manifest entry/entries: ${realEntries.join(", ")}`
    )
  }

  const realPreloads = findMswReferencesInHtml(realHtml)
  if (realPreloads.length) {
    throw new Error(
      `Real-backend build references an MSW asset in index.html: ${realPreloads.join(", ")}`
    )
  }

  if (realScripts.length) {
    const detail = realScripts
      .map((script) => `${script.file} (${script.markers.join(", ")})`)
      .join("; ")
    throw new Error(`Real-backend build emits MSW runtime code: ${detail}`)
  }
}

async function buildMode(outDir, apiUrl) {
  if (apiUrl) process.env.VITE_API_URL = apiUrl
  else delete process.env.VITE_API_URL

  rmSync(join(APP_DIR, outDir), { recursive: true, force: true })
  process.stdout.write(
    `\nBuilding ${apiUrl ? "real-backend" : "mock"} mode into ${outDir}...\n`
  )
  await build({
    root: APP_DIR,
    configFile: join(APP_DIR, "vite.config.ts"),
    logLevel: "warn",
    build: { outDir },
  })
}

function collect(outDir) {
  return {
    manifest: readManifest(outDir),
    mfManifest: JSON.parse(
      readFileSync(join(APP_DIR, outDir, "mf-manifest.json"), "utf8")
    ),
    html: readHtml(outDir),
    scripts: scanScripts(outDir),
    report: readChunkReport(outDir),
    sizes: readChunkSizes(outDir),
  }
}

/** Builds from the remotes that `pnpm build` already emitted, if present. */
function collectRemoteManifests() {
  const apps = []
  for (const remote of discoverRemoteApps()) {
    const path = join(REPO_ROOT, "apps", remote, "dist", "mf-manifest.json")
    if (!existsSync(path)) {
      if (process.env.CI) {
        throw new Error(
          `Missing ${path}; \`pnpm build\` must run before \`verify:real-build\` in CI so the Remote sharing contract is checked.`
        )
      }
      process.stdout.write(
        `\nSkipping ${remote} shared-singleton check: no ${path} (run \`pnpm build\` first).\n`
      )
      continue
    }
    apps.push({ app: remote, manifest: JSON.parse(readFileSync(path, "utf8")) })
  }
  return apps
}

export async function main() {
  // The chunk report contains absolute module paths; emit it for this
  // verification build only, never for production builds.
  process.env.CHUNK_REPORT = "1"

  // The mock build is the audited one; run it first because its outDir
  // contains the real build's outDir.
  await buildMode(MOCK_OUT_DIR)
  await buildMode(REAL_OUT_DIR, REAL_API_URL)

  const mock = collect(MOCK_OUT_DIR)
  const real = collect(REAL_OUT_DIR)
  assertBuilds({
    mockManifest: mock.manifest,
    mockHtml: mock.html,
    mockScripts: mock.scripts,
    realManifest: real.manifest,
    realHtml: real.html,
    realScripts: real.scripts,
  })

  assertChunkBoundaries({
    manifest: mock.manifest,
    report: mock.report,
    sizes: mock.sizes,
  })
  assertInitialClosure({
    manifest: mock.manifest,
    html: mock.html,
    report: mock.report,
  })

  const sharedNames = readContractSharedNames()
  assertSharedSingletons(
    [{ app: "host", manifest: mock.mfManifest }, ...collectRemoteManifests()],
    sharedNames
  )

  const mockMsw = findMswManifestEntries(mock.manifest)
  const entry = findEntryChunk(mock.manifest, mock.report)
  process.stdout.write(
    `\nMock build: MSW chunk present (${mockMsw.join(", ")}), not preloaded.\n`
  )
  process.stdout.write(
    `Mock build: entry ${entry.file} is ${mock.sizes[entry.file]} B and app-only; ` +
      `no chunk exceeds ${CHUNK_SIZE_LIMIT} B and no module is emitted twice.\n`
  )
  process.stdout.write(
    `Shared contract: ${sharedNames.join(", ")} declared once as singletons across Host and built Remotes.\n`
  )
  process.stdout.write(
    `Materialised React shares: ${MATERIALIZED_SHARED_DEPENDENCIES.join(", ")} are singleton shares (the client entry is shared).\n`
  )
  process.stdout.write(
    "Real-backend build: no MSW chunk, no MSW runtime code, no MSW preload.\n"
  )
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main()
    .then((code) => {
      process.exitCode = code ?? 0
    })
    .catch((error) => {
      process.stderr.write(`${error instanceof Error ? error.stack : error}\n`)
      process.exitCode = 1
    })
}

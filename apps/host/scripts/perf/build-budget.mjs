#!/usr/bin/env node
// Byte-budget calculator measured from the production build itself.
//
// Input: `dist/.vite/manifest.json` and the emitted assets. No browser and no
// Lighthouse report are involved, so the check is deterministic and runs in
// milliseconds after `vite build`.
//
// Per route, the measured bytes are the gzipped size of everything the Host
// downloads to render:
//
//   JS  = static `imports` closure of `index.html`
//       + static `imports` closure of the route's lazy chunk
//   CSS = every stylesheet referenced by those chunks
//
// Two route shapes exist after the microfrontend split (ADR-0028):
//
//   - Host-local routes (`/login`, `/settings`, ...) render from
//     `src/routes/<name>.tsx`.
//   - Remote routes (`/dashboard`, `/tasks`, `/users`, `/roles`) render from
//     the federation plugin's `loadRemote` dynamic entry
//     (`virtual:mf:...__loadRemote__<remote>_mf_1_<Module>__...`). This budget
//     measures only the Host's render path: the shared initial closure plus
//     the thin `loadRemote` facade. The Remote's own bundle is measured by
//     that app's `perf-budgets.json` (see `remote-budget.mjs`), so the two
//     numbers are reported separately and neither hides the other.
//
// Nested dynamic imports (interaction-time dialogs, the request-time mock
// worker) are excluded: they are not part of the route's static render path.
// HTTP headers are not counted; this is compressed body bytes only.
//
// The pure functions below are covered by `test/perf-build-budget.test.ts`;
// the command-line entry point only handles files, formatting, and exit codes.

import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { gzipSync } from "node:zlib"

import { budgetedRoutes, compareToBudgets, printBudgets } from "./budget.mjs"

const APP_DIR = fileURLToPath(new URL("../..", import.meta.url))
const DEFAULT_DIST = "dist"
const ROUTE_LOADERS_FILE = join(APP_DIR, "src/routes/route-loaders.ts")
const HOST_ALIAS_PREFIX = "@/"

/** Vite manifest key for a Host-local route: `/login` -> `src/routes/login.tsx`. */
export function routeSourceKey(route) {
  return `src/routes/${route.replace(/^\//, "")}.tsx`
}

/**
 * Classifies a `routeLoaders` entry by its import specifier.
 *
 * `@/routes/<name>` is a Host-local route. Any other `container/Module`
 * specifier is a Module Federation Remote expose (`tasks/TasksPage`,
 * `admin/UsersPage`). This is derived from the single source of truth rather
 * than a hardcoded route list, so a new Remote route cannot be measured as if
 * it were a Host chunk.
 */
export function routeEntryFromRoute(route, specifier) {
  if (specifier.startsWith(HOST_ALIAS_PREFIX)) {
    return { route, kind: "local", sourceKey: routeSourceKey(route) }
  }

  const remote = /^([^/@.][^/]*)\/([^/]+)$/.exec(specifier)
  if (remote) {
    return { route, kind: "remote", remote: remote[1], module: remote[2] }
  }

  throw new Error(
    `Unrecognized route loader specifier "${specifier}" for route "${route}"; expected "@/<path>" or "<remote>/<Module>".`
  )
}

/** Finds the `import("...")` specifier inside a route loader's initializer. */
function importSpecifierOf(node, typescript) {
  let specifier = null

  const visit = (child) => {
    if (specifier) return
    if (
      typescript.isCallExpression(child) &&
      child.expression.kind === typescript.SyntaxKind.ImportKeyword
    ) {
      const [argument] = child.arguments
      if (argument && typescript.isStringLiteral(argument)) {
        specifier = argument.text
      }
      return
    }
    typescript.forEachChild(child, visit)
  }

  visit(node)
  if (!specifier) {
    throw new Error(
      "Could not find a literal dynamic import in a route loader; expected import(\"...\")."
    )
  }
  return specifier
}

/**
 * Auditable route entries come from the app's own `routeLoaders` map, so
 * adding a route cannot silently leave it unmeasured. The file is parsed
 * instead of imported: it is TypeScript, and its `@/` aliases only resolve
 * inside the Vite build.
 */
export function resolveRouteEntries() {
  const typescript = createRequire(import.meta.url)("typescript")
  const sourceFile = typescript.createSourceFile(
    ROUTE_LOADERS_FILE,
    readFileSync(ROUTE_LOADERS_FILE, "utf8"),
    typescript.ScriptTarget.Latest,
    true
  )

  for (const statement of sourceFile.statements) {
    if (!typescript.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      if (!typescript.isIdentifier(declaration.name)) continue
      if (declaration.name.text !== "routeLoaders") continue

      // The initializer is wrapped by `satisfies Record<...>`; unwrap to the
      // object literal whose top-level keys are the route paths.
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

      const entries = initializer.properties
        .filter(typescript.isPropertyAssignment)
        .filter((property) => typescript.isStringLiteralLike(property.name))
        .map((property) =>
          routeEntryFromRoute(
            property.name.text,
            importSpecifierOf(property.initializer, typescript)
          )
        )

      if (entries.length === 0) continue
      return entries
    }
  }

  throw new Error(
    `Could not read route paths from ${ROUTE_LOADERS_FILE}; expected an object literal named "routeLoaders".`
  )
}

/**
 * The Vite manifest key for a route entry.
 *
 * Remote routes are keyed by the federation plugin's internal
 * `loadRemote` virtual module. The exact owner id is an implementation detail,
 * so match the stable `<remote>_mf_1_<Module>` portion.
 */
export function manifestKeyForEntry(manifest, entry) {
  if (entry.kind === "local") {
    if (!Object.hasOwn(manifest, entry.sourceKey)) {
      throw new Error(
        `Manifest has no entry "${entry.sourceKey}" for route "${entry.route}"; the route is not lazily imported from App or the build is stale.`
      )
    }
    return entry.sourceKey
  }

  const marker = `__loadRemote__${entry.remote}_mf_1_${entry.module}__`
  const key = Object.keys(manifest).find(
    (candidate) => candidate.startsWith("virtual:mf:") && candidate.includes(marker)
  )
  if (!key) {
    throw new Error(
      `Manifest has no federation loadRemote entry for route "${entry.route}" (${entry.remote}/${entry.module}); the Remote route is not lazily imported or the build is stale.`
    )
  }
  return key
}

/**
 * Manifest keys reachable through static `imports` from `roots`.
 * `dynamicImports` are not followed: they are interaction-time code.
 */
export function staticClosure(manifest, roots) {
  const seen = new Set()
  const visit = (key) => {
    if (seen.has(key)) return
    seen.add(key)
    for (const dependency of manifest[key]?.imports ?? []) visit(dependency)
  }

  for (const root of roots) visit(root)
  return seen
}

/**
 * Emitted scripts and stylesheets a route downloads to render, sorted and
 * deduplicated across the shared entry closure and the route's own chunk.
 */
export function routeAssets(manifest, entry) {
  const key = manifestKeyForEntry(manifest, entry)

  const scripts = new Set()
  const stylesheets = new Set()
  for (const closureKey of staticClosure(manifest, ["index.html", key])) {
    const manifestEntry = manifest[closureKey]
    if (!manifestEntry) continue
    if (manifestEntry.file?.endsWith(".js")) scripts.add(manifestEntry.file)
    for (const stylesheet of manifestEntry.css ?? [])
      stylesheets.add(stylesheet)
  }

  return {
    scripts: [...scripts].sort(),
    stylesheets: [...stylesheets].sort(),
  }
}

function sumBytes(files, fileBytes) {
  return files.reduce((total, file) => total + fileBytes(file), 0)
}

/** Byte summary for one route, in the shape `compareToBudgets` expects. */
export function summarizeRoute(manifest, entry, fileBytes) {
  const { scripts, stylesheets } = routeAssets(manifest, entry)
  return {
    route: entry.route,
    jsBytes: sumBytes(scripts, fileBytes),
    cssBytes: sumBytes(stylesheets, fileBytes),
  }
}

export function summarizeBuild({ manifest, entries, fileBytes }) {
  return entries.map((entry) => summarizeRoute(manifest, entry, fileBytes))
}

function parseArgs(argv) {
  const options = {
    dist: DEFAULT_DIST,
    budgets: join(APP_DIR, "perf-budgets.json"),
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === "--dist") options.dist = argv[++index]
    else if (arg === "--budgets") options.budgets = resolve(argv[++index])
    else throw new Error(`Unknown argument: ${arg}`)
  }

  return options
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv)
  const distDir = resolve(APP_DIR, options.dist)
  const manifest = JSON.parse(
    readFileSync(join(distDir, ".vite", "manifest.json"), "utf8")
  )
  const budgets = JSON.parse(readFileSync(options.budgets, "utf8"))
  const entries = resolveRouteEntries()

  process.stdout.write(
    `Routes: ${entries
      .map((entry) =>
        entry.kind === "remote"
          ? `${entry.route} (Host render path; Remote ${entry.remote}/${entry.module} measured separately)`
          : entry.route
      )
      .join(", ")}\n`
  )

  const summaries = summarizeBuild({
    manifest,
    entries,
    fileBytes: (file) => gzipSync(readFileSync(join(distDir, file))).length,
  })

  const missingRoutes = budgetedRoutes(budgets).filter(
    (route) => !summaries.some((summary) => summary.route === route)
  )
  if (missingRoutes.length) {
    throw new Error(
      `No route entry found for budgeted route(s): ${missingRoutes.join(", ")}`
    )
  }

  const failed = printBudgets(
    compareToBudgets(summaries, budgets),
    "Byte budgets (gzip bytes of the route's static JS/CSS closure)"
  )

  if (failed) {
    process.stderr.write("Performance byte budget breached.\n")
    return 1
  }

  process.stdout.write("All byte budgets pass.\n")
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = main()
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.stack : error}\n`)
    process.exitCode = 1
  }
}

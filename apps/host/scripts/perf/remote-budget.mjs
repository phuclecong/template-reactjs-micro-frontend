#!/usr/bin/env node
// Byte-budget calculator for a Module Federation Remote, measured from its
// built `dist/mf-manifest.json` and emitted assets. No browser is involved, so
// the check is deterministic and runs after `vite build`.
//
// Per Exposed module, the measured bytes are the gzipped size of the assets
// the plugin loads synchronously to render it:
//
//   JS  = `exposes[].assets.js.sync`   (the expose facade, its static import
//         closure, the federation bootstrap/preload helper, and the Remote's
//         own local shared import map)
//   CSS = `exposes[].assets.css.sync`
//
// `assets.js.async` is excluded on purpose. It contains interaction-time
// chunks (dialogs, sheets, lazy calendars) and the plugin's `__prebuild__`
// shared fallbacks; the Host supplies the shared singletons at runtime, so
// neither is part of the Remote's own render-path bundle. This mirrors the
// Host budget, which also excludes nested dynamic imports.
//
// Shared packages supplied by the Host (`react`, `react-dom`, Router, Refine,
// Query, i18next) do not appear in `js.sync`; they are the Host's cost. A
// Remote's budget therefore measures only what that app serves.
//
// The same script measures both Remotes (and would measure a future one):
//
//   node ../host/scripts/perf/remote-budget.mjs --app .
//
// The pure functions are covered by `test/perf-remote-budget.test.ts`.

import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { gzipSync } from "node:zlib"

import { compareToBudgets, printBudgets } from "./budget.mjs"

const DEFAULT_BUDGET_KEY = "*"

/** Sorted synchronous JS/CSS asset closure of one Exposed module. */
export function exposeAssets(manifest, exposePath) {
  const expose = manifest.exposes?.find((entry) => entry.path === exposePath)
  if (!expose) {
    throw new Error(
      `Manifest has no expose "${exposePath}"; the Remote's built manifest does not publish it.`
    )
  }

  return {
    js: [...(expose.assets?.js?.sync ?? [])].sort(),
    css: [...(expose.assets?.css?.sync ?? [])].sort(),
  }
}

/**
 * Utility families the shared-lib/ui components render inside a Remote. They
 * must appear in the Remote's own stylesheet because the Host's utilities
 * layer cannot supply Remote-only class names; a missing family means the
 * Remote's `@source` globs no longer scan the shared packages.
 */
export const SHARED_UTILITY_MARKERS = [
  { name: "aria-invalid", pattern: /aria-invalid/ },
  { name: "data-open", pattern: /data-open/ },
  { name: "focus-visible", pattern: /focus-visible/ },
  { name: "peer-", pattern: /peer-/ },
]

/** Shared-utility families absent from the built Remote CSS. */
export function findMissingSharedUtilities(cssText) {
  return SHARED_UTILITY_MARKERS.filter(
    (marker) => !marker.pattern.test(cssText)
  ).map((marker) => marker.name)
}

/** Budget keys in file order, excluding the `"*"` default. */
export function budgetedExposes(budgets) {
  return Object.keys(budgets).filter(
    (expose) => expose !== DEFAULT_BUDGET_KEY
  )
}

/**
 * Every manifest expose must have a budget and every budget must name a live
 * expose. A new page therefore cannot ship unmeasured, and a stale budget
 * cannot linger after a rename.
 */
export function assertBudgetedExposes(manifest, budgets) {
  const exposed = new Set((manifest.exposes ?? []).map((entry) => entry.path))
  const budgeted = budgetedExposes(budgets)

  const missing = [...exposed]
    .filter((expose) => !budgeted.includes(expose))
    .sort()
  const stale = budgeted.filter((expose) => !exposed.has(expose)).sort()
  if (missing.length === 0 && stale.length === 0) return

  const problems = []
  if (missing.length) problems.push(`missing budget for expose(s): ${missing.join(", ")}`)
  if (stale.length) problems.push(`no longer exposes budgeted module(s): ${stale.join(", ")}`)
  throw new Error(`Remote budget mismatch: ${problems.join("; ")}`)
}

function sumBytes(files, fileBytes) {
  return files.reduce((total, file) => total + fileBytes(file), 0)
}

/** Byte summary for one expose, in the shape `compareToBudgets` expects. */
export function summarizeExpose(manifest, exposePath, fileBytes) {
  const { js, css } = exposeAssets(manifest, exposePath)
  return {
    route: exposePath,
    jsBytes: sumBytes(js, fileBytes),
    cssBytes: sumBytes(css, fileBytes),
  }
}

export function summarizeManifest({ manifest, exposes, fileBytes }) {
  return exposes.map((expose) =>
    summarizeExpose(manifest, expose, fileBytes)
  )
}

function parseArgs(argv) {
  const options = { app: process.cwd(), manifest: null, budgets: null }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === "--app") options.app = resolve(argv[++index])
    else if (arg === "--manifest") options.manifest = resolve(argv[++index])
    else if (arg === "--budgets") options.budgets = resolve(argv[++index])
    else throw new Error(`Unknown argument: ${arg}`)
  }

  options.manifest ??= join(options.app, "dist", "mf-manifest.json")
  options.budgets ??= join(options.app, "perf-budgets.json")
  return options
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv)
  const manifest = JSON.parse(readFileSync(options.manifest, "utf8"))
  const budgets = JSON.parse(readFileSync(options.budgets, "utf8"))

  assertBudgetedExposes(manifest, budgets)

  const distDir = dirname(options.manifest)
  const exposes = budgetedExposes(budgets)
  const summaries = summarizeManifest({
    manifest,
    exposes,
    fileBytes: (file) => gzipSync(readFileSync(join(distDir, file))).length,
  })

  process.stdout.write(
    `Remote: ${manifest.id ?? "<unknown>"} (${options.manifest})\n`
  )
  const failed = printBudgets(
    compareToBudgets(summaries, budgets),
    "Remote byte budgets (gzip bytes of each expose's synchronous JS/CSS closure)",
    "Expose"
  )

  if (failed) {
    process.stderr.write("Remote performance byte budget breached.\n")
    return 1
  }

  // Prove the Remote's `@source` globs cover the shared packages it renders.
  const cssText = exposes
    .flatMap((expose) => exposeAssets(manifest, expose).css)
    .map((file) => readFileSync(join(distDir, file), "utf8"))
    .join("\n")
  const missingUtilities = findMissingSharedUtilities(cssText)
  if (missingUtilities.length) {
    process.stderr.write(
      `Remote CSS is missing utilities rendered by shared components: ${missingUtilities.join(", ")}. ` +
        "Check the Remote's @source globs for packages/ui, packages/shared-lib, packages/date-utils, and packages/api.\n"
    )
    return 1
  }
  process.stdout.write(
    `Remote CSS carries shared-component utilities (${SHARED_UTILITY_MARKERS.map(
      (marker) => marker.name
    ).join(", ")}).\n`
  )

  process.stdout.write("All Remote byte budgets pass.\n")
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

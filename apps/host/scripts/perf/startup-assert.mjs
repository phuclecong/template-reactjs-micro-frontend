#!/usr/bin/env node
// Startup artifact assertion for the microfrontend Host.
//
// The Host must not fetch a Remote entry at startup or while idle. This reads
// the production build and proves it two ways:
//
//   1. `dist/.vite/mf-preload.json` (emitted by the federation plugin) lists
//      no Remote entries or Remote manifests. Its `hostInit` array is allowed
//      to contain the Host's own same-origin bootstrap (`remoteEntry.js`).
//   2. `dist/index.html` contains no Remote origin. The Remote URLs are read
//      from the built `dist/mf-manifest.json` (`remotes[].entry`), so the
//      check does not depend on which environment variables built the app.
//
// The behavioural companion is `e2e/loading.spec.ts`, which asserts the
// browser actually makes no request to a Remote origin before navigation.
//
// The pure functions are covered by `test/perf-startup.test.ts`.

import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const APP_DIR = fileURLToPath(new URL("../..", import.meta.url))

function asList(value) {
  return Array.isArray(value) ? value : []
}

/** Problems with the plugin's startup preload list. */
export function startupPreloadProblems(preload) {
  const problems = []
  const remoteEntries = asList(preload?.remoteEntries)
  const remoteManifests = asList(preload?.remoteManifests)

  if (remoteEntries.length) {
    problems.push(
      `mf-preload.json lists Remote entries at startup: ${remoteEntries.join(", ")}`
    )
  }
  if (remoteManifests.length) {
    problems.push(
      `mf-preload.json lists Remote manifests at startup: ${remoteManifests.join(", ")}`
    )
  }
  return problems
}

/** Distinct Remote origins present in the Host HTML. */
export function findRemoteOriginsInHtml(html, remoteManifest) {
  const origins = new Set()
  for (const remote of remoteManifest?.remotes ?? []) {
    if (typeof remote?.entry !== "string") continue
    origins.add(new URL(remote.entry).origin)
  }

  return [...origins]
    .filter((origin) => html.includes(origin))
    .sort()
}

/** Throws unless the startup artifact fetches no Remote. */
export function assertStartupHygiene({ preload, html, remoteManifest }) {
  const problems = startupPreloadProblems(preload)

  for (const origin of findRemoteOriginsInHtml(html, remoteManifest)) {
    problems.push(
      `dist/index.html references Remote origin ${origin}; a Remote entry would load at startup.`
    )
  }

  if (problems.length) {
    throw new Error(`Startup assertion failed:\n- ${problems.join("\n- ")}`)
  }
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"))
}

export function main(argv = []) {
  let dist = join(APP_DIR, "dist")
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--dist") dist = resolve(argv[++index])
    else throw new Error(`Unknown argument: ${argv[index]}`)
  }

  const preload = readJson(join(dist, ".vite", "mf-preload.json"))
  const html = readFileSync(join(dist, "index.html"), "utf8")
  const remoteManifest = readJson(join(dist, "mf-manifest.json"))

  assertStartupHygiene({ preload, html, remoteManifest })

  process.stdout.write(
    "Startup assertion passed: mf-preload.json has no Remote entries/manifests " +
      "and index.html contains no Remote origin.\n"
  )
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.stack : error}\n`)
    process.exitCode = 1
  }
}

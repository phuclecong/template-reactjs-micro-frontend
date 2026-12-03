// Behavioural tests for the composed production preview server. The seam is
// HTTP: status codes, cache headers, CORS headers, and SPA fallback. These
// mirror the Vercel rules in apps/*/vercel.json and the acceptance checks in
// ticket #11.

import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, before, test } from "node:test"

import { startComposed } from "./serve-composed.mjs"

const HOST_ORIGIN = "http://localhost:4173"
const PREVIEW_HOST_ORIGIN = "https://host-preview.example.com"

let workspace
let instances
let serversByName

function write(filePath, contents = "// fixture\n") {
  mkdirSync(join(filePath, ".."), { recursive: true })
  writeFileSync(filePath, contents)
}

before(async () => {
  workspace = mkdtempSync(join(tmpdir(), "serve-composed-"))

  const hostDist = join(workspace, "host")
  write(join(hostDist, "index.html"), '<!doctype html><div id="root"></div>')
  write(join(hostDist, "remoteEntry.js"))
  write(join(hostDist, "assets", "host-entry-abc123.js"))

  const tasksDist = join(workspace, "tasks")
  write(join(tasksDist, "index.html"), '<!doctype html><div id="root"></div>')
  write(join(tasksDist, "remoteEntry.js"))
  write(join(tasksDist, "mf-manifest.json"), "{}")
  write(join(tasksDist, "mf-stats.json"), "{}")
  write(join(tasksDist, "assets", "TasksPage-def456.js"))

  const adminDist = join(workspace, "admin")
  write(join(adminDist, "index.html"), '<!doctype html><div id="root"></div>')
  write(join(adminDist, "remoteEntry.js"))

  instances = await startComposed({
    apps: [
      { name: "host", port: 0, dist: hostDist, spa: true, cors: false },
      { name: "tasks", port: 0, dist: tasksDist, spa: false, cors: true },
      { name: "admin", port: 0, dist: adminDist, spa: false, cors: true },
    ],
    allowedOrigins: [HOST_ORIGIN, PREVIEW_HOST_ORIGIN],
    log: () => {},
  })

  serversByName = new Map(
    instances.map((instance) => [instance.name, instance.baseUrl])
  )
})

after(async () => {
  await Promise.all(
    (instances ?? []).map(
      (instance) => new Promise((resolve) => instance.server.close(resolve))
    )
  )
  if (workspace) rmSync(workspace, { recursive: true, force: true })
})

test("Remote entry is revalidated and carries the pinned Host CORS origin", async () => {
  const response = await fetch(`${serversByName.get("tasks")}/remoteEntry.js`)

  assert.equal(response.status, 200)
  assert.equal(
    response.headers.get("cache-control"),
    "no-cache, must-revalidate, max-age=0"
  )
  assert.equal(response.headers.get("access-control-allow-origin"), HOST_ORIGIN)
  assert.equal(
    response.headers.get("access-control-allow-methods"),
    "GET, HEAD"
  )
  assert.match(response.headers.get("content-type"), /javascript/)
})

test("Remote manifest and stats are revalidated and CORS-enabled", async () => {
  for (const path of ["/mf-manifest.json", "/mf-stats.json"]) {
    const response = await fetch(`${serversByName.get("tasks")}${path}`)

    assert.equal(response.status, 200)
    assert.equal(
      response.headers.get("cache-control"),
      "no-cache, must-revalidate, max-age=0"
    )
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      HOST_ORIGIN
    )
  }
})

test("Remote hashed assets are immutable and CORS-enabled", async () => {
  const response = await fetch(
    `${serversByName.get("tasks")}/assets/TasksPage-def456.js`
  )

  assert.equal(response.status, 200)
  assert.equal(
    response.headers.get("cache-control"),
    "public, max-age=31536000, immutable"
  )
  assert.equal(response.headers.get("access-control-allow-origin"), HOST_ORIGIN)
})

test("a missing Remote chunk returns 404, never the SPA document", async () => {
  const response = await fetch(
    `${serversByName.get("tasks")}/assets/missing-chunk.js`
  )

  assert.equal(response.status, 404)
  const body = await response.text()
  assert.doesNotMatch(body, /<div id="root">/)
})

test("Remote index documents are not cached and are not CORS-enabled", async () => {
  const response = await fetch(`${serversByName.get("tasks")}/index.html`)

  assert.equal(response.status, 200)
  assert.equal(response.headers.get("cache-control"), "no-cache")
  assert.equal(response.headers.get("access-control-allow-origin"), null)
})

test("Host keeps the SPA fallback but still applies asset caching", async () => {
  const route = await fetch(`${serversByName.get("host")}/dashboard`)
  assert.equal(route.status, 200)
  assert.match(route.headers.get("content-type"), /html/)
  assert.match(await route.text(), /<div id="root">/)

  const asset = await fetch(
    `${serversByName.get("host")}/assets/host-entry-abc123.js`
  )
  assert.equal(asset.status, 200)
  assert.equal(
    asset.headers.get("cache-control"),
    "public, max-age=31536000, immutable"
  )
})

test("an allowed preview Host origin is echoed; a disallowed origin is not", async () => {
  const allowed = await fetch(`${serversByName.get("tasks")}/remoteEntry.js`, {
    headers: { Origin: PREVIEW_HOST_ORIGIN },
  })
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    PREVIEW_HOST_ORIGIN
  )
  assert.equal(allowed.headers.get("vary"), "Origin")

  // A static allowlist cannot echo an arbitrary origin; the pinned production
  // origin is returned so the browser itself rejects the cross-origin load.
  const denied = await fetch(`${serversByName.get("tasks")}/remoteEntry.js`, {
    headers: { Origin: "https://evil.example.com" },
  })
  assert.equal(denied.headers.get("access-control-allow-origin"), HOST_ORIGIN)
  assert.notEqual(denied.headers.get("access-control-allow-origin"), "*")
})

test("OPTIONS preflight for a Remote entry is answered without a body", async () => {
  const response = await fetch(`${serversByName.get("tasks")}/remoteEntry.js`, {
    method: "OPTIONS",
    headers: {
      Origin: HOST_ORIGIN,
      "Access-Control-Request-Method": "GET",
    },
  })

  assert.equal(response.status, 204)
  assert.equal(response.headers.get("access-control-allow-origin"), HOST_ORIGIN)
  assert.equal(
    response.headers.get("access-control-allow-methods"),
    "GET, HEAD"
  )
})

test("requests cannot escape the dist directory", async () => {
  const response = await fetch(
    `${serversByName.get("tasks")}/%2e%2e/%2e%2e/etc/passwd`
  )

  assert.equal(response.status, 404)
})

test("a missing dist fails with a clear, actionable message", async () => {
  await assert.rejects(
    () =>
      startComposed({
        apps: [
          {
            name: "tasks",
            port: 0,
            dist: join(workspace, "does-not-exist"),
            spa: false,
            cors: true,
          },
        ],
        allowedOrigins: [HOST_ORIGIN],
        log: () => {},
      }),
    (error) => {
      assert.match(error.message, /Missing build output/)
      assert.match(error.message, /does-not-exist/)
      assert.match(error.message, /pnpm build/)
      return true
    }
  )
})

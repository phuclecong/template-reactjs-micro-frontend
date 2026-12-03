#!/usr/bin/env node
// Serves the three production builds composed, with the same SPA-fallback,
// caching, and CORS semantics as apps/*/vercel.json:
//
//   Host   http://localhost:4173  apps/host/dist   SPA fallback, no CORS
//   tasks  http://localhost:4174  apps/tasks/dist  no fallback, Host CORS
//   admin  http://localhost:4175  apps/admin/dist  no fallback, Host CORS
//
// Build first, with the Remote entry URLs matching these ports:
//
//   VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \
//   VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \
//   pnpm build
//
// Then `pnpm serve:composed`. Dependency-free by design: Node built-ins only.

import { createServer } from "node:http"
import { existsSync, statSync, createReadStream } from "node:fs"
import { extname, join, resolve, sep } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)))

export const DEFAULT_HOST_ORIGIN = "http://localhost:4173"

/** Stable-named federation files: revalidated on every load. */
export const FEDERATION_ENTRY_PATHS = new Set([
  "/remoteEntry.js",
  "/mf-manifest.json",
  "/mf-stats.json",
])

export const DEFAULT_APPS = [
  {
    name: "host",
    port: 4173,
    dist: join(REPO_ROOT, "apps/host/dist"),
    spa: true,
    cors: false,
  },
  {
    name: "tasks",
    port: 4174,
    dist: join(REPO_ROOT, "apps/tasks/dist"),
    spa: false,
    cors: true,
  },
  {
    name: "admin",
    port: 4175,
    dist: join(REPO_ROOT, "apps/admin/dist"),
    spa: false,
    cors: true,
  },
]

const CACHE_NO_CACHE = "no-cache, must-revalidate, max-age=0"
const CACHE_IMMUTABLE = "public, max-age=31536000, immutable"

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
}

/** True for the cross-origin files a Host loads from a Remote. */
export function isFederationFile(pathname) {
  return FEDERATION_ENTRY_PATHS.has(pathname) || pathname.startsWith("/assets/")
}

/**
 * Mirrors the Vercel static-header rules: stable entry/manifest files and the
 * HTML document revalidate; hashed assets are immutable.
 */
export function cacheControlFor(pathname) {
  if (FEDERATION_ENTRY_PATHS.has(pathname)) return CACHE_NO_CACHE
  if (pathname.startsWith("/assets/")) return CACHE_IMMUTABLE
  return "no-cache"
}

/**
 * Vercel static headers cannot echo a dynamic `Origin`, so the production Host
 * origin is pinned. Locally we can do slightly better: echo an allowlisted
 * origin (preview Hosts) and fall back to the pinned origin otherwise. A
 * disallowed origin still receives the pinned value, which the browser rejects.
 */
export function corsHeadersFor(origin, allowedOrigins) {
  const pinned = allowedOrigins[0]
  const allowed = origin && allowedOrigins.includes(origin) ? origin : pinned
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, HEAD",
    ...(origin ? { Vary: "Origin" } : {}),
  }
}

function contentTypeFor(filePath) {
  return (
    CONTENT_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream"
  )
}

/**
 * Resolves a URL pathname to a file on disk. Returns `{ status, file }`.
 * `spa` apps fall back to `index.html` for unknown routes; Remotes never do,
 * so a missing chunk is a 404 instead of HTML with a 200.
 */
export function resolveRequestFile({ pathname, distDir, spa }) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return { status: 400 }
  }

  const relative = decoded === "/" ? "/index.html" : decoded
  const root = resolve(distDir)
  const candidate = resolve(root, `.${relative}`)

  // Refuse traversal outside the build root.
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    return { status: 404 }
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return { status: 200, file: candidate }
  }

  if (spa) {
    const index = join(root, "index.html")
    if (existsSync(index)) return { status: 200, file: index }
  }

  return { status: 404 }
}

function sendHeadThenBody(response, status, headers) {
  response.writeHead(status, headers)
}

function handleRequest(app, options, request, response) {
  const url = new URL(request.url ?? "/", "http://localhost")
  const pathname = url.pathname
  const withCors = app.cors && isFederationFile(pathname)

  if (withCors && request.method === "OPTIONS" && request.headers.origin) {
    response.writeHead(204, {
      ...corsHeadersFor(request.headers.origin, options.allowedOrigins),
      "Content-Length": "0",
    })
    response.end()
    return
  }

  const { status, file } = resolveRequestFile({
    pathname,
    distDir: app.dist,
    spa: app.spa,
  })

  const headers = {
    "Cache-Control": cacheControlFor(pathname),
    "X-Content-Type-Options": "nosniff",
    ...(withCors
      ? corsHeadersFor(request.headers.origin, options.allowedOrigins)
      : {}),
  }

  if (status !== 200 || !file) {
    headers["Content-Type"] = "text/plain; charset=utf-8"
    headers["Content-Length"] = String(Buffer.byteLength("Not Found"))
    sendHeadThenBody(response, status, headers)
    response.end(request.method === "HEAD" ? undefined : "Not Found")
    return
  }

  headers["Content-Type"] = contentTypeFor(file)
  headers["Content-Length"] = String(statSync(file).size)
  sendHeadThenBody(response, 200, headers)

  if (request.method === "HEAD") {
    response.end()
    return
  }

  const stream = createReadStream(file)
  stream.on("error", () => response.destroy())
  stream.pipe(response)
}

function listen(app, options) {
  return new Promise((resolvePromise, reject) => {
    const server = createServer((request, response) =>
      handleRequest(app, options, request, response)
    )
    server.once("error", reject)
    server.listen(app.port, "127.0.0.1", () => {
      const address = server.address()
      const port =
        typeof address === "object" && address ? address.port : app.port
      resolvePromise({
        name: app.name,
        port,
        baseUrl: `http://localhost:${port}`,
        server,
      })
    })
  })
}

/** Throws before binding any port when a build is missing. */
export function assertBuildsExist(apps) {
  const missing = apps.filter(
    (app) => !existsSync(app.dist) || !statSync(app.dist).isDirectory()
  )
  if (missing.length === 0) return

  const lines = missing.map((app) => `  ${app.name}: ${app.dist}`)
  throw new Error(
    [
      "Missing build output for the composed preview:",
      ...lines,
      "",
      "Build all three apps first, with the Remote entry URLs pointing at the",
      "composed preview ports:",
      "",
      "  VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \\",
      "  VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \\",
      "  pnpm build",
    ].join("\n")
  )
}

/**
 * Starts one HTTP server per app. Tests pass `port: 0` to bind an ephemeral
 * port. Returns `{ name, port, baseUrl, server }[]`.
 */
export async function startComposed({
  apps = DEFAULT_APPS,
  allowedOrigins = [DEFAULT_HOST_ORIGIN],
  log = () => {},
} = {}) {
  assertBuildsExist(apps)
  const options = { allowedOrigins }
  const instances = []
  try {
    for (const app of apps) {
      const instance = await listen(app, options)
      instances.push(instance)
      log(`${app.name.padEnd(5)} ${instance.baseUrl}  ${app.dist}`)
    }
    return instances
  } catch (error) {
    for (const instance of instances) instance.server.close()
    throw error
  }
}

function parseAllowedOrigins(value) {
  if (!value) return [DEFAULT_HOST_ORIGIN]
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
  return origins.length > 0 ? origins : [DEFAULT_HOST_ORIGIN]
}

async function main() {
  const allowedOrigins = parseAllowedOrigins(
    process.env.COMPOSED_ALLOWED_ORIGINS
  )
  const instances = await startComposed({
    allowedOrigins,
    log: (line) => console.log(line),
  })

  console.log(
    `\nComposed preview ready. Allowed Host origins: ${allowedOrigins.join(", ")}`
  )
  console.log("Press Ctrl+C to stop.")

  const shutdown = () => {
    for (const instance of instances) instance.server.close()
    process.exit(0)
  }
  process.on("SIGINT", shutdown)
  process.on("SIGTERM", shutdown)
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`\nserve-composed: ${error.message}`)
    process.exit(1)
  })
}

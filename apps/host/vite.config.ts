import path from "path"
import { defineConfig, loadEnv, type Plugin } from "vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { federation } from "@module-federation/vite"
import { SHARED_DEPENDENCIES } from "@workspace/remote-contract"

import { VENDOR_CODE_SPLITTING } from "./scripts/perf/vendor-groups.mjs"

const DEFAULT_TASKS_REMOTE_ENTRY = "http://localhost:5174/remoteEntry.js"
const DEFAULT_ADMIN_REMOTE_ENTRY = "http://localhost:5175/remoteEntry.js"

/**
 * Resolves a Remote entry URL. Local development and CI may rely on the
 * localhost fallback, but a deployed Host that silently points at localhost
 * loads no Remote at all, so a production build with the variable unset logs a
 * loud warning naming the variable to set.
 */
function remoteEntryFor(
  variable: string,
  configured: string | undefined,
  fallback: string,
  mode: string
): string {
  if (configured) return configured
  if (mode === "production") {
    console.warn(
      `[module-federation] ${variable} is unset. This production build will ` +
        `load the Remote from ${fallback}. Deployed Host builds must set ` +
        `${variable}.`
    )
  }
  return fallback
}

/**
 * Records which modules landed in each emitted chunk. `build.manifest` lists
 * chunk files and imports but not module membership, and the build-output gate
 * must prove the entry chunk carries no vendor code. Emitted only when
 * `CHUNK_REPORT=1` (set by `verify:real-build`); production builds do not ship
 * the report, which contains absolute module paths.
 */
function chunkReportPlugin(): Plugin {
  return {
    name: "chunk-report",
    generateBundle(_options, bundle) {
      if (process.env.CHUNK_REPORT !== "1") return

      const report: Record<string, string[]> = {}
      for (const [file, output] of Object.entries(bundle)) {
        if (output.type === "chunk" && file.endsWith(".js")) {
          report[file] = Object.keys(output.modules)
        }
      }
      this.emitFile({
        type: "asset",
        fileName: ".vite/chunk-report.json",
        source: JSON.stringify(report),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_")
  // The Remote URL is embedded at build time. Local and CI builds without the
  // variable fall back to the documented localhost default; a production build
  // with the variable unset warns because that bundle cannot reach a deployed
  // Remote.
  const tasksRemoteEntry = remoteEntryFor(
    "VITE_REMOTE_TASKS_URL",
    process.env.VITE_REMOTE_TASKS_URL ?? env.VITE_REMOTE_TASKS_URL,
    DEFAULT_TASKS_REMOTE_ENTRY,
    mode
  )
  const adminRemoteEntry = remoteEntryFor(
    "VITE_REMOTE_ADMIN_URL",
    process.env.VITE_REMOTE_ADMIN_URL ?? env.VITE_REMOTE_ADMIN_URL,
    DEFAULT_ADMIN_REMOTE_ENTRY,
    mode
  )

  return {
    plugins: [
      // Federation runs first: it must see the original module graph before
      // React/Tailwind transform it. See the research notes on plugin order.
      federation({
        name: "host",
        // The Host's own local container. It is same-origin and is not a
        // Remote entry; `loaded-first` keeps the *tasks* entry off startup.
        filename: "remoteEntry.js",
        remotes: {
          tasks: {
            type: "module",
            name: "tasks",
            entry: tasksRemoteEntry,
            entryGlobalName: "tasks",
            shareScope: "default",
          },
          // Not fetched until a route imports an admin expose; the
          // `loaded-first` strategy keeps this entry off startup.
          admin: {
            type: "module",
            name: "admin",
            entry: adminRemoteEntry,
            entryGlobalName: "admin",
            shareScope: "default",
          },
        },
        shared: SHARED_DEPENDENCIES,
        // CRITICAL: version-first (the default) preloads Remote entries at
        // startup. loaded-first plus dynamic imports keeps the Remote lazy.
        shareStrategy: "loaded-first",
        hostInitInjectLocation: "html",
        manifest: true,
        dts: false,
        dev: { remoteHmr: true },
      }),
      react(),
      tailwindcss(),
      chunkReportPlugin(),
    ],
    build: {
      // Emit `.vite/manifest.json` so route-chunk separation, preloads, and
      // the "no chunk requested at startup" contract can be verified from the
      // production build rather than inferred from source imports.
      manifest: true,
      rolldownOptions: {
        output: {
          // Family vendor chunks, `$initial` only. Group definitions are shared
          // with the verifier so the split and its gate cannot drift. See ADR-0017.
          codeSplitting: VENDOR_CODE_SPLITTING,
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        // MSW's browser build eagerly constructs a cookie jar backed by
        // `tough-cookie` -> `tldts` (250 kB minified) even though the mock API
        // never uses cookies. Alias it to an inert jar so the mock worker stays
        // off the critical path. See `src/utils/stubs/tough-cookie.ts`.
        "tough-cookie": path.resolve(
          __dirname,
          "./src/utils/stubs/tough-cookie.ts"
        ),
        // `simple-rest` imports axios even though this app passes the fetch
        // client in `@/utils/http-client`. The stub satisfies module evaluation
        // and throws if the unused default transport is ever called.
        axios: path.resolve(__dirname, "./src/utils/stubs/axios.ts"),
      },
      // pnpm monorepo: `@workspace/ui` and `@workspace/shared-lib` are linked via
      // symlink and each declares its own `react`/`react-dom`. Force a single
      // instance so hooks dispatch against one React (avoids "invalid hook call").
      // `react-i18next` is deduped too so linked packages share one provider
      // context instead of resolving a second copy with no initialized instance.
      dedupe: ["react", "react-dom", "react-i18next"],
    },
    server: {
      port: 5173,
      strictPort: true,
      // Remote asset URLs must point at the Host origin in dev.
      origin: "http://localhost:5173",
    },
    preview: {
      port: 4173,
      strictPort: true,
      // The Host document and its own chunks are same-origin, so no CORS. The
      // per-path caching rules (revalidate the entry, immutable assets) are
      // exercised by `pnpm serve:composed`, which mirrors the Vercel config.
    },
  }
})

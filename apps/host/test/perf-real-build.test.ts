import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  assertChunkBoundaries,
  assertInitialClosure,
  assertNoDuplicateModules,
  assertSharedSingletons,
  discoverRemoteApps,
  findDuplicateModules,
  findEntryChunk,
  findMswManifestEntries,
  findMswMarkersInSource,
  findMswReferencesInHtml,
  findOversizedChunks,
  findReferencedScripts,
  findVendorModules,
  MATERIALIZED_SHARED_DEPENDENCIES,
  sharedNamesFromSource,
} from "../scripts/perf/verify-real-build.mjs"
import {
  FORBIDDEN_IN_INITIAL,
  packageNameOf,
} from "../scripts/perf/vendor-groups.mjs"

describe("vendor group matching", () => {
  it("extracts the package name from pnpm-resolved ids", () => {
    expect(
      packageNameOf(
        "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js"
      )
    ).toBe("react")
    expect(
      packageNameOf(
        "/repo/node_modules/.pnpm/@refinedev+core@5.0.12/node_modules/@refinedev/core/dist/index.js"
      )
    ).toBe("@refinedev/core")
    expect(
      packageNameOf(
        "C:\\repo\\node_modules\\.pnpm\\react-dom@19.2.6\\node_modules\\react-dom\\index.js"
      )
    ).toBe("react-dom")
  })

  it("returns null for first-party and virtual modules", () => {
    expect(packageNameOf("/repo/apps/host/src/App.tsx")).toBeNull()
    expect(packageNameOf("\0commonjsHelpers.js")).toBeNull()
  })

  it("keeps the forbidden initial-closure packages", () => {
    expect(FORBIDDEN_IN_INITIAL).toEqual([
      "date-fns",
      "react-day-picker",
      "@tanstack/react-table",
      "zod",
    ])
  })
})

describe("contract shared-dependency parsing", () => {
  it("reads the SHARED_DEPENDENCIES keys from the contract source", () => {
    const source = `
      export const SHARED_DEPENDENCIES = {
        react: { singleton: true, requiredVersion: "^19.2.6", strictVersion: false },
        "react-dom": { singleton: true, requiredVersion: "^19.2.6", strictVersion: false },
      } as const satisfies Record<string, SharedDependency>
    `

    expect(sharedNamesFromSource(source)).toEqual(["react", "react-dom"])
  })

  it("throws when the contract has no SHARED_DEPENDENCIES literal", () => {
    expect(() => sharedNamesFromSource("export const other = 1")).toThrow(
      /Could not read SHARED_DEPENDENCIES/
    )
  })
})

describe("shared singleton assertions", () => {
  const sharedNames = ["react", "react-dom", "@refinedev/core"]

  function app(app: string, version = "19.2.6", extra = {}) {
    return {
      app,
      manifest: {
        shared: [...sharedNames, ...MATERIALIZED_SHARED_DEPENDENCIES].map(
          (name) => ({
            name,
            singleton: true,
            version,
          })
        ),
        remotes: [],
        ...extra,
      },
    }
  }

  it("accepts every app declaring the contract's shared singletons at one version", () => {
    expect(() =>
      assertSharedSingletons(
        [app("host"), app("tasks"), app("admin")],
        sharedNames
      )
    ).not.toThrow()
  })

  it("rejects an app that omits a shared dependency", () => {
    const tasks = app("tasks")
    tasks.manifest.shared = tasks.manifest.shared.filter(
      (entry: { name: string }) => entry.name !== "react"
    )

    expect(() =>
      assertSharedSingletons([app("host"), tasks], sharedNames)
    ).toThrow(/tasks: shared dependency "react" is not declared/)
  })

  it("rejects the same shared dependency declared twice in one app", () => {
    const host = app("host")
    host.manifest.shared.push({
      name: "react",
      singleton: true,
      version: "19.2.6",
    })

    expect(() =>
      assertSharedSingletons([host], sharedNames)
    ).toThrow(/host: shared dependency "react" is declared 2 times/)
  })

  it("rejects a non-singleton shared entry, including plugin subpaths", () => {
    const host = app("host", "19.2.6", {
      shared: [
        ...sharedNames.map((name) => ({
          name,
          singleton: true,
          version: "19.2.6",
        })),
        { name: "react/jsx-runtime", singleton: false, version: "19.2.6" },
      ],
    })

    expect(() =>
      assertSharedSingletons([host], sharedNames)
    ).toThrow(/react\/jsx-runtime" is not a singleton/)
  })

  it("rejects version skew for a shared singleton across apps", () => {
    expect(() =>
      assertSharedSingletons(
        [app("host", "19.2.6"), app("tasks", "19.1.0")],
        sharedNames
      )
    ).toThrow(/shared dependency "react" has version skew/)
  })

  it("requires the plugin-materialised react-dom/client singleton", () => {
    expect(MATERIALIZED_SHARED_DEPENDENCIES).toEqual([
      "react/jsx-runtime",
      "react-dom/client",
    ])

    const tasks = app("tasks")
    tasks.manifest.shared = tasks.manifest.shared.filter(
      (entry: { name: string }) => entry.name !== "react-dom/client"
    )

    expect(() =>
      assertSharedSingletons([app("host"), tasks], sharedNames)
    ).toThrow(/materialised shared dependency "react-dom\/client" is not declared/)
  })

  it("rejects a Remote that declares its own remotes", () => {
    const tasks = app("tasks", "19.2.6", {
      remotes: [{ alias: "admin", entry: "http://localhost:5175/remoteEntry.js" }],
    })

    expect(() =>
      assertSharedSingletons([app("host"), tasks], sharedNames)
    ).toThrow(/Remote "tasks" declares remotes/)
  })
})

describe("duplicate module detection", () => {
  it("finds every module id emitted into more than one chunk", () => {
    const report = {
      "assets/a.js": ["/repo/apps/host/src/main.tsx", "/repo/react/index.js"],
      "assets/b.js": ["/repo/react/index.js", "/repo/lodash/index.js"],
      "assets/c.js": ["/repo/apps/host/src/main.tsx"],
    }

    expect(findDuplicateModules(report)).toEqual([
      { module: "/repo/apps/host/src/main.tsx", files: ["assets/a.js", "assets/c.js"] },
      { module: "/repo/react/index.js", files: ["assets/a.js", "assets/b.js"] },
    ])
    expect(() => assertNoDuplicateModules(report)).toThrow(
      /duplicated across chunks/
    )
  })

  it("accepts a chunk graph with no repeated module ids", () => {
    const report = {
      "assets/a.js": ["/repo/react/index.js"],
      "assets/b.js": ["/repo/react-dom/index.js"],
    }

    expect(findDuplicateModules(report)).toEqual([])
    expect(() => assertNoDuplicateModules(report)).not.toThrow()
  })
})

describe("chunk boundary lookup", () => {
  const chunkSizes = {
    "assets/index-abc.js": 731_557,
    "assets/vendor-react-def.js": 178_000,
    "assets/tasks-123.js": 12_000,
  }

  const manifest = {
    "index.html": { file: "assets/index-abc.js", isEntry: true },
  }

  const report = {
    "assets/index-abc.js": [
      "/repo/apps/host/src/main.tsx",
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ],
    "assets/vendor-react-def.js": [
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ],
  }

  it("reports only chunks above the size limit", () => {
    expect(findOversizedChunks(chunkSizes, 500_000)).toEqual([
      { file: "assets/index-abc.js", bytes: 731_557 },
    ])
    expect(findOversizedChunks(chunkSizes, 800_000)).toEqual([])
  })

  it("finds the entry chunk and its modules", () => {
    expect(findEntryChunk(manifest, report)).toEqual({
      file: "assets/index-abc.js",
      modules: report["assets/index-abc.js"],
    })
  })

  it("returns null when the manifest has no entry", () => {
    expect(findEntryChunk({}, report)).toBeNull()
    expect(findEntryChunk(manifest, {})).toEqual({
      file: "assets/index-abc.js",
      modules: [],
    })
  })

  it("separates vendor modules from first-party ones", () => {
    expect(findVendorModules(report["assets/index-abc.js"])).toEqual([
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ])
  })
})

function chunkReport() {
  return {
    "assets/index-abc.js": ["/repo/apps/host/src/main.tsx"],
    "assets/_virtual_mf_loadShare_react.js": [
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ],
    "assets/_virtual_mf_loadShare_refine.js": [
      "/repo/node_modules/.pnpm/@refinedev+core@5.0.12/node_modules/@refinedev/core/index.js",
    ],
    "assets/_virtual_mf_loadShare_router.js": [
      "/repo/node_modules/.pnpm/react-router@7.18.5/node_modules/react-router/index.js",
    ],
  }
}

function chunkSizes() {
  return Object.fromEntries(
    Object.keys(chunkReport()).map((file) => [file, 10_000])
  )
}

describe("chunk boundary assertions", () => {
  const manifest = {
    "index.html": { file: "assets/index-abc.js", isEntry: true, imports: [] },
  }

  it("accepts an app-only entry and a warning-free build", () => {
    expect(() =>
      assertChunkBoundaries({
        manifest,
        report: chunkReport(),
        sizes: chunkSizes(),
      })
    ).not.toThrow()
  })

  it("rejects an emitted chunk above the warning limit", () => {
    const sizes = chunkSizes()
    sizes["assets/_virtual_mf_loadShare_react.js"] = 500_001

    expect(() =>
      assertChunkBoundaries({
        manifest,
        report: chunkReport(),
        sizes,
      })
    ).toThrow(/500001/)
  })

  it("rejects vendor modules inside the entry chunk", () => {
    const report = chunkReport()
    report["assets/index-abc.js"] = [
      "/repo/apps/host/src/main.tsx",
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ]

    expect(() =>
      assertChunkBoundaries({ manifest, report, sizes: chunkSizes() })
    ).toThrow(/entry.*node_modules/i)
  })

  it("rejects an entry chunk at or above its app-code ceiling", () => {
    for (const bytes of [150_000, 150_001]) {
      const sizes = chunkSizes()
      sizes["assets/index-abc.js"] = bytes

      expect(() =>
        assertChunkBoundaries({
          manifest,
          report: chunkReport(),
          sizes,
        })
      ).toThrow(/entry.*15000/)
    }
  })

  it("rejects an entry chunk with no recorded size", () => {
    const sizes = chunkSizes()
    delete sizes["assets/index-abc.js"]

    expect(() =>
      assertChunkBoundaries({
        manifest,
        report: chunkReport(),
        sizes,
      })
    ).toThrow(/index-abc\.js has no recorded size/)
  })

  it("rejects a module emitted into two chunks (a duplicate instance)", () => {
    const report = chunkReport()
    report["assets/_virtual_mf_loadShare_react.js"] = [
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
      "/repo/apps/host/src/main.tsx",
    ]

    expect(() =>
      assertChunkBoundaries({ manifest, report, sizes: chunkSizes() })
    ).toThrow(/duplicated across chunks/)
  })
})

describe("initial closure assertions", () => {
  const manifest = {
    "index.html": {
      file: "assets/index-abc.js",
      isEntry: true,
      imports: ["_vendor-react-abc.js"],
      dynamicImports: ["src/routes/tasks.tsx"],
    },
    "_vendor-react-abc.js": {
      file: "assets/vendor-react-abc.js",
      imports: [],
    },
    "src/routes/tasks.tsx": {
      file: "assets/tasks-123.js",
      isDynamicEntry: true,
      imports: ["_date-abc.js"],
    },
    "_date-abc.js": { file: "assets/date-abc.js" },
  }

  const report = {
    "assets/index-abc.js": ["/repo/apps/host/src/main.tsx"],
    "assets/vendor-react-abc.js": [
      "/repo/node_modules/.pnpm/react@19.2.6/node_modules/react/index.js",
    ],
    "assets/tasks-123.js": ["/repo/apps/host/src/routes/tasks.tsx"],
    "assets/date-abc.js": [
      "/repo/node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/index.js",
    ],
  }

  const html =
    '<link rel="modulepreload" href="/assets/vendor-react-abc.js">' +
    '<script type="module" src="/assets/index-abc.js"></script>'

  it("reads the static import closure from the manifest", () => {
    expect(() =>
      assertInitialClosure({ manifest, html, report })
    ).not.toThrow()
  })

  it("allows the federation runtime's own bootstrap preloads", () => {
    const mfHtml =
      html +
      '<link rel="modulepreload" href="/assets/mf-entry-bootstrap-abc.js">' +
      '<link rel="modulepreload" href="/assets/hostInit-abc.js">' +
      '<link rel="modulepreload" href="/remoteEntry.js">' +
      '<link rel="modulepreload" href="/assets/_virtual_mf-localSharedImportMap_host-abc.js">'

    expect(() =>
      assertInitialClosure({ manifest, html: mfHtml, report })
    ).not.toThrow()
  })

  it("rejects the shared components index in the initial closure", () => {
    const leaked = {
      ...report,
      "assets/index-abc.js": [
        "/repo/apps/host/src/main.tsx",
        "/repo/packages/shared-lib/src/components/index.ts",
      ],
    }

    expect(() =>
      assertInitialClosure({ manifest, html, report: leaked })
    ).toThrow(/shared components index/i)
  })

  it("accepts a direct shared-lib subpath module in the initial closure", () => {
    const direct = {
      ...report,
      "assets/index-abc.js": [
        "/repo/apps/host/src/main.tsx",
        "/repo/packages/shared-lib/src/components/table-page-layout.tsx",
      ],
    }

    expect(() =>
      assertInitialClosure({ manifest, html, report: direct })
    ).not.toThrow()
  })

  it("rejects a forbidden package in a closure chunk", () => {
    const leaked = {
      ...report,
      "assets/vendor-react-abc.js": [
        "/repo/node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/index.js",
      ],
    }

    expect(() =>
      assertInitialClosure({ manifest, html, report: leaked })
    ).toThrow(/date-fns/)
  })

  it("rejects a route preload outside the initial closure", () => {
    const leakingHtml =
      html + '<link rel="modulepreload" href="/assets/tasks-123.js">'

    expect(() =>
      assertInitialClosure({ manifest, html: leakingHtml, report })
    ).toThrow(/tasks-123\.js/)
  })

  it("rejects a missing preload for a closure chunk", () => {
    const waterfallHtml =
      '<script type="module" src="/assets/index-abc.js"></script>'

    expect(() =>
      assertInitialClosure({ manifest, html: waterfallHtml, report })
    ).toThrow(/vendor-react-abc\.js has no preload/)
  })

  it("collects script and modulepreload URLs", () => {
    expect(findReferencedScripts(html)).toEqual([
      "assets/index-abc.js",
      "assets/vendor-react-abc.js",
    ])
  })
})

describe("real-backend build assertion", () => {
  const mockManifest = {
    "index.html": {
      file: "assets/index-abc.js",
      isEntry: true,
      dynamicImports: ["src/utils/msw.ts"],
    },
    "src/utils/msw.ts": {
      file: "assets/msw-def.js",
      name: "msw",
      src: "src/utils/msw.ts",
      isDynamicEntry: true,
    },
  }

  const realManifest = {
    "index.html": {
      file: "assets/index-xyz.js",
      isEntry: true,
      dynamicImports: ["src/routes/tasks.tsx"],
    },
    "src/routes/tasks.tsx": {
      file: "assets/tasks-123.js",
      name: "tasks",
      src: "src/routes/tasks.tsx",
      isDynamicEntry: true,
    },
  }

  it("finds the mock worker chunks in the audited mock build", () => {
    expect(findMswManifestEntries(mockManifest)).toEqual(["src/utils/msw.ts"])
  })

  it("finds no mock worker chunk in a real-backend manifest", () => {
    expect(findMswManifestEntries(realManifest)).toEqual([])
  })

  it("detects MSW runtime code in emitted assets", () => {
    expect(
      findMswMarkersInSource("const worker = setupWorker(...handlers)")
    ).toEqual(["setupWorker"])
    expect(
      findMswMarkersInSource("await navigator.serviceWorker.ready")
    ).toEqual([])
  })

  it("detects a preload reference to a mock worker chunk", () => {
    const html =
      '<link rel="modulepreload" href="/assets/msw-def.js">' +
      '<script type="module" src="/assets/index-abc.js"></script>'

    expect(findMswReferencesInHtml(html)).toEqual(["msw-def.js"])
    expect(
      findMswReferencesInHtml('<script src="/assets/index-abc.js"></script>')
    ).toEqual([])
  })
})

describe("discoverRemoteApps", () => {
  it("discovers Module Federation apps except the Host", () => {
    const root = mkdtempSync(join(tmpdir(), "mf-discover-"))
    const writeApp = (dir: string, manifest: Record<string, unknown>) => {
      mkdirSync(join(root, "apps", dir), { recursive: true })
      writeFileSync(
        join(root, "apps", dir, "package.json"),
        JSON.stringify(manifest)
      )
    }

    try {
      writeApp("host", {
        name: "host",
        devDependencies: { "@module-federation/vite": "1.25.2" },
      })
      writeApp("tasks", {
        name: "tasks",
        dependencies: { "@module-federation/vite": "1.25.2" },
      })
      writeApp("admin", {
        name: "admin",
        devDependencies: { "@module-federation/vite": "1.25.2" },
      })
      writeApp("docs", { name: "docs" })

      expect(discoverRemoteApps(root)).toEqual(["admin", "tasks"])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it("finds the repository's current Remotes without a hardcoded list", () => {
    expect(discoverRemoteApps()).toEqual(["admin", "tasks"])
  })
})

import { describe, expect, it } from "vitest"

import {
  manifestKeyForEntry,
  routeAssets,
  routeEntryFromRoute,
  routeSourceKey,
  staticClosure,
  summarizeBuild,
  summarizeRoute,
} from "../scripts/perf/build-budget.mjs"

/**
 * The topology under test: the Host renders local routes from
 * `src/routes/<name>.tsx` chunks, and Remote routes from the federation
 * plugin's `loadRemote` dynamic entry. Both paths share the `index.html`
 * initial closure.
 */
const manifest = {
  "index.html": {
    file: "assets/index.js",
    imports: ["_runtime.js", "_vendor.js"],
    dynamicImports: [
      "src/routes/login.tsx",
      "virtual:mf:__mfe_internal__host__loadRemote__tasks_mf_1_TasksPage__mf_owner__1__loadRemote__.js",
      "src/utils/msw.ts",
    ],
    css: ["assets/index.css"],
  },
  "_runtime.js": { file: "assets/runtime.js", imports: [] },
  "_vendor.js": { file: "assets/vendor.js", imports: ["_runtime.js"] },
  "src/routes/login.tsx": {
    file: "assets/login.js",
    imports: ["index.html", "_vendor.js"],
  },
  "virtual:mf:__mfe_internal__host__loadRemote__tasks_mf_1_TasksPage__mf_owner__1__loadRemote__.js":
    {
      file: "assets/tasks-entry.js",
      imports: ["_vendor.js"],
      dynamicImports: [
        "virtual:mf:__mfe_internal__host__mf_owner__1__H_A_I__hostAutoInit__H_A_I__.js",
      ],
    },
  "src/utils/msw.ts": { file: "assets/msw.js", imports: [] },
}

const fileBytes = {
  "assets/index.js": 100,
  "assets/runtime.js": 10,
  "assets/vendor.js": 50,
  "assets/index.css": 30,
  "assets/login.js": 40,
  "assets/tasks-entry.js": 5,
  "assets/msw.js": 999,
}

const sizeOf = (file: string) => fileBytes[file]

const loginEntry = routeEntryFromRoute("/login", "@/routes/login")
const tasksEntry = routeEntryFromRoute("/tasks", "tasks/TasksPage")

describe("routeSourceKey", () => {
  it("maps a route path to its Host route chunk", () => {
    expect(routeSourceKey("/login")).toBe("src/routes/login.tsx")
    expect(routeSourceKey("/settings")).toBe("src/routes/settings.tsx")
  })
})

describe("routeEntryFromRoute", () => {
  it("classifies an alias import as a Host-local route", () => {
    expect(routeEntryFromRoute("/login", "@/routes/login")).toEqual({
      route: "/login",
      kind: "local",
      sourceKey: "src/routes/login.tsx",
    })
  })

  it("classifies a remote specifier as a Remote route", () => {
    expect(routeEntryFromRoute("/tasks", "tasks/TasksPage")).toEqual({
      route: "/tasks",
      kind: "remote",
      remote: "tasks",
      module: "TasksPage",
    })
  })

  it("rejects a specifier that is neither a Host alias nor a remote module", () => {
    expect(() => routeEntryFromRoute("/weird", "./relative.tsx")).toThrow(
      /Unrecognized route loader specifier/
    )
  })
})

describe("manifestKeyForEntry", () => {
  it("uses the route source key for a local route", () => {
    expect(manifestKeyForEntry(manifest, loginEntry)).toBe(
      "src/routes/login.tsx"
    )
  })

  it("finds the federation loadRemote entry for a remote route", () => {
    expect(manifestKeyForEntry(manifest, tasksEntry)).toBe(
      "virtual:mf:__mfe_internal__host__loadRemote__tasks_mf_1_TasksPage__mf_owner__1__loadRemote__.js"
    )
  })

  it("throws with a clear message when a local chunk is missing", () => {
    const missing = routeEntryFromRoute("/settings", "@/routes/settings")
    expect(() => manifestKeyForEntry(manifest, missing)).toThrow(
      /Manifest has no entry "src\/routes\/settings\.tsx" for route "\/settings"/
    )
  })

  it("throws with a clear message when a remote loadRemote entry is missing", () => {
    const missing = routeEntryFromRoute("/dashboard", "tasks/DashboardPage")
    expect(() => manifestKeyForEntry(manifest, missing)).toThrow(
      /Manifest has no federation loadRemote entry for route "\/dashboard" \(tasks\/DashboardPage\)/
    )
  })
})

describe("staticClosure", () => {
  it("follows static imports and tolerates cycles", () => {
    const closure = staticClosure(manifest, ["index.html"])

    expect([...closure].sort()).toEqual(
      ["_runtime.js", "_vendor.js", "index.html"].sort()
    )
  })

  it("does not follow dynamic imports", () => {
    const closure = staticClosure(manifest, [
      "index.html",
      "src/routes/login.tsx",
    ])

    expect(closure.has("src/utils/msw.ts")).toBe(false)
    expect(closure.has("assets/msw.js")).toBe(false)
  })
})

describe("routeAssets", () => {
  it("returns the sorted, deduplicated scripts and stylesheets for a local route", () => {
    expect(routeAssets(manifest, loginEntry)).toEqual({
      scripts: [
        "assets/index.js",
        "assets/login.js",
        "assets/runtime.js",
        "assets/vendor.js",
      ],
      stylesheets: ["assets/index.css"],
    })
  })

  it("measures a Remote route from the Host's render path, not the Remote bundle", () => {
    expect(routeAssets(manifest, tasksEntry)).toEqual({
      scripts: [
        "assets/index.js",
        "assets/runtime.js",
        "assets/tasks-entry.js",
        "assets/vendor.js",
      ],
      stylesheets: ["assets/index.css"],
    })
  })
})

describe("summarizeRoute", () => {
  it("sums JS and CSS bytes separately and counts shared chunks once", () => {
    expect(summarizeRoute(manifest, loginEntry, sizeOf)).toEqual({
      route: "/login",
      jsBytes: 200,
      cssBytes: 30,
    })
  })

  it("excludes chunks reached only through dynamic imports", () => {
    expect(summarizeRoute(manifest, tasksEntry, sizeOf)).toEqual({
      route: "/tasks",
      jsBytes: 165,
      cssBytes: 30,
    })
  })
})

describe("summarizeBuild", () => {
  it("returns one summary per route in the order given", () => {
    expect(
      summarizeBuild({
        manifest,
        entries: [loginEntry, tasksEntry],
        fileBytes: sizeOf,
      }).map((summary: { route: string }) => summary.route)
    ).toEqual(["/login", "/tasks"])
  })
})

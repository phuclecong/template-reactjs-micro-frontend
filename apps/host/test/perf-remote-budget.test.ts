import { describe, expect, it } from "vitest"

import { compareToBudgets } from "../scripts/perf/budget.mjs"
import {
  assertBudgetedExposes,
  budgetedExposes,
  exposeAssets,
  findMissingSharedUtilities,
  summarizeExpose,
  summarizeManifest,
} from "../scripts/perf/remote-budget.mjs"

/**
 * A Remote's `mf-manifest.json` lists, per Exposed module, the assets the
 * plugin loads synchronously to render it (`assets.js.sync`) and the
 * interaction-time / shared-fallback assets it loads later
 * (`assets.js.async`). The budget measures the synchronous closure only,
 * matching the Host's route budget, which excludes dynamic imports.
 */
const manifest = {
  id: "tasks",
  exposes: [
    {
      path: "./TasksPage",
      assets: {
        js: {
          sync: ["assets/b.js", "assets/a.js", "assets/shared.js"],
          async: ["assets/drawer.js", "assets/prebuild-react.js"],
        },
        css: { sync: ["assets/remote.css"], async: [] },
      },
    },
    {
      path: "./DashboardPage",
      assets: {
        js: {
          sync: ["assets/dashboard.js", "assets/shared.js"],
          async: ["assets/chart.js"],
        },
        css: { sync: ["assets/remote.css"], async: [] },
      },
    },
  ],
  shared: [{ name: "react", singleton: true }],
  remotes: [],
}

const fileBytes: Record<string, number> = {
  "assets/a.js": 100,
  "assets/b.js": 200,
  "assets/shared.js": 50,
  "assets/drawer.js": 900,
  "assets/prebuild-react.js": 900,
  "assets/dashboard.js": 500,
  "assets/chart.js": 900,
  "assets/remote.css": 30,
}

const sizeOf = (file: string) => fileBytes[file]

describe("exposeAssets", () => {
  it("returns the sorted synchronous JS and CSS closure of an expose", () => {
    expect(exposeAssets(manifest, "./TasksPage")).toEqual({
      js: ["assets/a.js", "assets/b.js", "assets/shared.js"],
      css: ["assets/remote.css"],
    })
  })

  it("excludes async assets because they are interaction-time or shared fallbacks", () => {
    const { js } = exposeAssets(manifest, "./TasksPage")
    expect(js).not.toContain("assets/drawer.js")
    expect(js).not.toContain("assets/prebuild-react.js")
  })

  it("throws when the manifest does not expose the module", () => {
    expect(() => exposeAssets(manifest, "./MissingPage")).toThrow(
      /Manifest has no expose "\.\/MissingPage"/
    )
  })
})

describe("summarizeExpose", () => {
  it("sums gzipped JS and CSS bytes for the expose's synchronous closure", () => {
    expect(summarizeExpose(manifest, "./TasksPage", sizeOf)).toEqual({
      route: "./TasksPage",
      jsBytes: 350,
      cssBytes: 30,
    })
  })
})

describe("summarizeManifest", () => {
  it("returns one summary per expose in the order given", () => {
    expect(
      summarizeManifest({
        manifest,
        exposes: ["./DashboardPage", "./TasksPage"],
        fileBytes: sizeOf,
      }).map((summary: { route: string }) => summary.route)
    ).toEqual(["./DashboardPage", "./TasksPage"])
  })
})

describe("budgetedExposes", () => {
  it("returns every budget key other than the default", () => {
    expect(
      budgetedExposes({ "*": {}, "./TasksPage": {}, "./DashboardPage": {} })
    ).toEqual(["./TasksPage", "./DashboardPage"])
    expect(budgetedExposes({ "./TasksPage": {} })).toEqual(["./TasksPage"])
  })
})

describe("assertBudgetedExposes", () => {
  it("accepts a budget that covers exactly the manifest's exposes", () => {
    expect(() =>
      assertBudgetedExposes(manifest, {
        "./TasksPage": { jsBytes: 1, cssBytes: 1 },
        "./DashboardPage": { jsBytes: 1, cssBytes: 1 },
      })
    ).not.toThrow()
  })

  it("rejects an expose with no budget so a new page cannot go unmeasured", () => {
    expect(() =>
      assertBudgetedExposes(manifest, {
        "./TasksPage": { jsBytes: 1, cssBytes: 1 },
      })
    ).toThrow(/missing budget for expose\(s\): \.\/DashboardPage/)
  })

  it("rejects a budget for an expose the manifest no longer publishes", () => {
    expect(() =>
      assertBudgetedExposes(manifest, {
        "./TasksPage": { jsBytes: 1, cssBytes: 1 },
        "./DashboardPage": { jsBytes: 1, cssBytes: 1 },
        "./RemovedPage": { jsBytes: 1, cssBytes: 1 },
      })
    ).toThrow(/no longer exposes budgeted module\(s\): \.\/RemovedPage/)
  })
})

describe("shared-component utility coverage", () => {
  const sharedCss = [
    ".aria-invalid\\:border-destructive[aria-invalid=true]{border-color:red}",
    ".data-open\\:animate-in[data-open]{animation:x}",
    ".focus-visible\\:ring-1:focus-visible{--tw-ring:1}",
    ".peer:disabled~.peer-disabled\\:opacity-50{opacity:.5}",
  ].join("\n")

  it("accepts CSS that carries the utilities shared components render", () => {
    expect(findMissingSharedUtilities(sharedCss)).toEqual([])
  })

  it("reports each utility family absent from the Remote stylesheet", () => {
    expect(findMissingSharedUtilities("")).toEqual([
      "aria-invalid",
      "data-open",
      "focus-visible",
      "peer-",
    ])
  })
})

describe("compareToBudgets", () => {
  it("compares Remote expose summaries against the same per-metric ceilings", () => {
    const summaries = summarizeManifest({
      manifest,
      exposes: ["./TasksPage"],
      fileBytes: sizeOf,
    })
    const comparisons = compareToBudgets(summaries, {
      "./TasksPage": { jsBytes: 349, cssBytes: 31 },
    })

    expect(comparisons[0].passed).toBe(false)
    expect(comparisons[0].entries).toEqual([
      { metric: "jsBytes", measured: 350, ceiling: 349, passed: false },
      { metric: "cssBytes", measured: 30, ceiling: 31, passed: true },
    ])
  })
})

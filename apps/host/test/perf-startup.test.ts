import { describe, expect, it } from "vitest"

import {
  assertStartupHygiene,
  findRemoteOriginsInHtml,
  startupPreloadProblems,
} from "../scripts/perf/startup-assert.mjs"

const remoteManifest = {
  remotes: [
    {
      federationContainerName: "tasks",
      moduleName: "DashboardPage",
      alias: "tasks",
      entry: "http://localhost:5174/remoteEntry.js",
    },
    {
      federationContainerName: "tasks",
      moduleName: "TasksPage",
      alias: "tasks",
      entry: "http://localhost:5174/remoteEntry.js",
    },
    {
      federationContainerName: "admin",
      moduleName: "UsersPage",
      alias: "admin",
      entry: "http://localhost:5175/remoteEntry.js",
    },
  ],
}

const cleanPreload = {
  hostInit: ["assets/hostInit-abc.js", "remoteEntry.js"],
  remoteEntries: [],
  remoteManifests: [],
}

const cleanHtml =
  '<script type="module" src="/assets/mf-entry-bootstrap-abc.js"></script>' +
  '<link rel="modulepreload" href="/remoteEntry.js">'

describe("startupPreloadProblems", () => {
  it("accepts an empty Remote preload list with a populated Host bootstrap", () => {
    expect(startupPreloadProblems(cleanPreload)).toEqual([])
  })

  it("rejects a Remote entry in the startup preload list", () => {
    expect(
      startupPreloadProblems({
        ...cleanPreload,
        remoteEntries: ["http://localhost:5174/remoteEntry.js"],
      })
    ).toEqual([
      "mf-preload.json lists Remote entries at startup: http://localhost:5174/remoteEntry.js",
    ])
  })

  it("rejects a Remote manifest in the startup preload list", () => {
    expect(
      startupPreloadProblems({
        ...cleanPreload,
        remoteManifests: ["https://tasks.example.com/mf-manifest.json"],
      })
    ).toEqual([
      "mf-preload.json lists Remote manifests at startup: https://tasks.example.com/mf-manifest.json",
    ])
  })
})

describe("findRemoteOriginsInHtml", () => {
  it("finds no Remote origin when HTML only loads same-origin bootstrap assets", () => {
    expect(findRemoteOriginsInHtml(cleanHtml, remoteManifest)).toEqual([])
  })

  it("finds a Remote origin embedded as a modulepreload", () => {
    const html =
      cleanHtml +
      '<link rel="modulepreload" href="http://localhost:5174/remoteEntry.js">'

    expect(findRemoteOriginsInHtml(html, remoteManifest)).toEqual([
      "http://localhost:5174",
    ])
  })

  it("finds a Remote origin embedded in an inline URL string", () => {
    const html =
      cleanHtml +
      '<script>const entry = "http://localhost:5175/remoteEntry.js"</script>'

    expect(findRemoteOriginsInHtml(html, remoteManifest)).toEqual([
      "http://localhost:5175",
    ])
  })

  it("deduplicates repeated Remote entries", () => {
    const html = cleanHtml + "http://localhost:5174/remoteEntry.js"

    expect(findRemoteOriginsInHtml(html, remoteManifest)).toEqual([
      "http://localhost:5174",
    ])
  })
})

describe("assertStartupHygiene", () => {
  it("accepts a clean startup artifact", () => {
    expect(() =>
      assertStartupHygiene({
        preload: cleanPreload,
        html: cleanHtml,
        remoteManifest,
      })
    ).not.toThrow()
  })

  it("rejects any Remote fetch at startup", () => {
    expect(() =>
      assertStartupHygiene({
        preload: {
          ...cleanPreload,
          remoteEntries: ["http://localhost:5174/remoteEntry.js"],
        },
        html: cleanHtml,
        remoteManifest,
      })
    ).toThrow(/Remote entries at startup/)

    expect(() =>
      assertStartupHygiene({
        preload: cleanPreload,
        html: cleanHtml + "http://localhost:5175/remoteEntry.js",
        remoteManifest,
      })
    ).toThrow(/Remote origin/)
  })
})

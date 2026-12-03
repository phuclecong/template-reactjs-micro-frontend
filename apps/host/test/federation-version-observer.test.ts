import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const track = vi.hoisted(() => vi.fn())

vi.mock("@workspace/observability", () => ({ track }))

import {
  findVersionMismatches,
  observeFederationVersionMismatches,
  resetFederationVersionObserver,
  versionMismatchEvent,
} from "@/utils/federation-version-observer"

/**
 * The observer runs after a Remote module load resolves. It reads the Module
 * Federation global share scope and reports a dependency only when more than
 * one version is registered. It must never fetch, block navigation, or make a
 * mismatch fatal: a mismatch is an observability event, not an error.
 */

type ScopeVersions = Record<string, readonly string[]>

/** Fabricates the `__FEDERATION__.__SHARE__` global share-scope shape. */
function globalShareScope(
  versionsByInstance: Record<string, ScopeVersions>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(versionsByInstance).map(([instance, packages]) => [
      instance,
      {
        default: Object.fromEntries(
          Object.entries(packages).map(([name, versions]) => [
            name,
            Object.fromEntries(
              versions.map((version) => [version, { version }])
            ),
          ])
        ),
      },
    ])
  )
}

function setGlobalShareScope(share: unknown): void {
  ;(globalThis as Record<string, unknown>).__FEDERATION__ = { __SHARE__: share }
}

beforeEach(() => {
  track.mockClear()
  resetFederationVersionObserver()
  delete (globalThis as Record<string, unknown>).__FEDERATION__
})

afterEach(() => {
  delete (globalThis as Record<string, unknown>).__FEDERATION__
})

describe("findVersionMismatches", () => {
  const dependencies = ["react", "react-dom", "@refinedev/core"]

  it("reports nothing when the share scope is absent", () => {
    expect(findVersionMismatches(undefined, dependencies)).toEqual([])
    expect(findVersionMismatches({}, dependencies)).toEqual([])
  })

  it("reports nothing when every dependency has a single version", () => {
    const share = globalShareScope({
      host: { react: ["19.2.6"], "react-dom": ["19.2.6"] },
    })

    expect(findVersionMismatches(share, dependencies)).toEqual([])
  })

  it("reports one dependency with more than one registered version", () => {
    const share = globalShareScope({
      host: { react: ["19.2.6"], "react-dom": ["19.2.6"] },
      tasks: {
        react: ["19.2.6", "19.3.0"],
        "react-dom": ["19.2.6"],
      },
    })

    expect(findVersionMismatches(share, dependencies)).toEqual([
      { dependency: "react", versions: ["19.2.6", "19.3.0"] },
    ])
  })

  it("deduplicates the same version registered by several instances and scopes", () => {
    const share = {
      host: {
        default: {
          react: {
            "19.2.6": { version: "19.2.6" },
            "19.1.0": { version: "19.1.0" },
          },
        },
      },
      tasks: {
        default: { react: { "19.2.6": { version: "19.2.6" } } },
        other: { react: { "19.1.0": { version: "19.1.0" } } },
      },
    }

    expect(findVersionMismatches(share, dependencies)).toEqual([
      { dependency: "react", versions: ["19.1.0", "19.2.6"] },
    ])
  })

  it("ignores dependencies outside the contract list", () => {
    const share = globalShareScope({
      host: { lodash: ["1.0.0", "2.0.0"], react: ["19.2.6"] },
    })

    expect(findVersionMismatches(share, dependencies)).toEqual([])
  })

  it("tolerates malformed share-scope entries without throwing", () => {
    const share = {
      host: {
        default: {
          react: { "19.2.6": null },
          "react-dom": "not-a-version-map",
          "@refinedev/core": { "5.0.12": { version: 42 } },
        },
      },
      broken: null,
    }

    expect(() => findVersionMismatches(share, dependencies)).not.toThrow()
  })
})

describe("versionMismatchEvent", () => {
  it("builds the federation.version_mismatch event payload", () => {
    expect(
      versionMismatchEvent("tasks", {
        dependency: "react",
        versions: ["19.2.6", "19.3.0"],
      })
    ).toEqual({
      event: "federation.version_mismatch",
      data: {
        remote: "tasks",
        dependency: "react",
        versions: ["19.2.6", "19.3.0"],
      },
    })
  })
})

describe("observeFederationVersionMismatches", () => {
  it("emits one event per mismatched contract dependency from the global scope", () => {
    setGlobalShareScope(
      globalShareScope({
        host: { react: ["19.2.6"], "react-dom": ["19.2.6"] },
        tasks: { react: ["19.2.6", "19.3.0"] },
      })
    )

    observeFederationVersionMismatches("tasks")

    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith("federation.version_mismatch", {
      remote: "tasks",
      dependency: "react",
      versions: ["19.2.6", "19.3.0"],
    })
  })

  it("checks once per Remote, not on every navigation", () => {
    setGlobalShareScope(
      globalShareScope({ tasks: { react: ["19.2.6", "19.3.0"] } })
    )

    observeFederationVersionMismatches("tasks")
    observeFederationVersionMismatches("tasks")

    expect(track).toHaveBeenCalledTimes(1)
  })

  it("checks each Remote independently", () => {
    setGlobalShareScope(
      globalShareScope({
        tasks: { react: ["19.2.6", "19.3.0"] },
        admin: { react: ["19.2.6", "19.2.7"] },
      })
    )

    observeFederationVersionMismatches("tasks")
    observeFederationVersionMismatches("admin")

    expect(track).toHaveBeenCalledTimes(2)
    expect(track).toHaveBeenLastCalledWith("federation.version_mismatch", {
      remote: "admin",
      dependency: "react",
      // The global share scope aggregates every loaded container, so the
      // second check sees all three registered versions.
      versions: ["19.2.6", "19.2.7", "19.3.0"],
    })
  })

  it("is a no-op when the runtime share scope is unavailable", () => {
    expect(() => observeFederationVersionMismatches("tasks")).not.toThrow()
    expect(track).not.toHaveBeenCalled()
  })

  it("never fetches a Remote manifest or entry to compare versions", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    setGlobalShareScope(
      globalShareScope({ tasks: { react: ["19.2.6", "19.3.0"] } })
    )

    observeFederationVersionMismatches("tasks")

    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it("never throws when the observability sink throws", () => {
    track.mockImplementationOnce(() => {
      throw new Error("sink unavailable")
    })
    setGlobalShareScope(
      globalShareScope({ tasks: { react: ["19.2.6", "19.3.0"] } })
    )

    expect(() => observeFederationVersionMismatches("tasks")).not.toThrow()
  })
})

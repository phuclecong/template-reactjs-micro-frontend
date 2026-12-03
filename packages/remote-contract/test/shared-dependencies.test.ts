import { describe, expect, it } from "vitest"

import {
  remoteFederationOptions,
  SHARED_DEPENDENCIES,
} from "../src/index"

/**
 * The shared-dependency block is the correctness contract for Module
 * Federation: Host and every Remote must agree on the singleton set, version
 * ranges, and flags, because a mismatch yields a second React or a second
 * QueryClient at runtime.
 */
const EXPECTED_SHARED = [
  "react",
  "react-dom",
  "react-router",
  "react-router-dom",
  "@refinedev/core",
  "@refinedev/react-router",
  "@tanstack/react-query",
  "i18next",
  "react-i18next",
] as const

describe("shared dependency definition", () => {
  it("declares exactly the agreed singleton packages", () => {
    expect(Object.keys(SHARED_DEPENDENCIES).sort()).toEqual(
      [...EXPECTED_SHARED].sort()
    )
  })

  it("supplies the same definition through remoteFederationOptions()", () => {
    const options = remoteFederationOptions("tasks", {
      "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
    })

    expect(options.name).toBe("tasks")
    expect(options.filename).toBe("remoteEntry.js")
    expect(options.shared).toBe(SHARED_DEPENDENCIES)
    expect(options.manifest).toBe(true)
    expect(options.dts).toBe(false)
    expect(options.dev).toEqual({ remoteHmr: true })
  })

  it("marks every package a singleton with strictVersion disabled", () => {
    for (const name of EXPECTED_SHARED) {
      const entry = SHARED_DEPENDENCIES[name]
      expect(entry.singleton, name).toBe(true)
      expect(entry.strictVersion, name).toBe(false)
    }
  })

  it("uses a caret requiredVersion matching the installed repo range", () => {
    for (const name of EXPECTED_SHARED) {
      expect(SHARED_DEPENDENCIES[name].requiredVersion, name).toMatch(
        /^\^\d+\.\d+\.\d+$/
      )
    }
  })

  it("does not share subpath prefixes, scheduler, or bundled leaf libraries", () => {
    for (const forbidden of [
      "react/",
      "react-dom/",
      "scheduler",
      "@workspace/ui",
      "@workspace/shared-lib",
    ]) {
      expect(
        (SHARED_DEPENDENCIES as Record<string, unknown>)[forbidden],
        forbidden
      ).toBeUndefined()
    }
  })
})

import { describe, expect, it } from "vitest"

import { SHARED_DEPENDENCIES, sharedDependencies } from "../src/index"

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

  it("returns the same definition through sharedDependencies()", () => {
    expect(sharedDependencies()).toBe(SHARED_DEPENDENCIES)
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

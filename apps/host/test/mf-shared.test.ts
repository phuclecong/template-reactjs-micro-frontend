import { describe, expect, it } from "vitest"

import { shared } from "../../../mf.shared.mjs"

/**
 * The shared-dependency block is the correctness contract for Module
 * Federation: Host and every Remote must agree on the singleton set, the
 * version ranges, and the singleton flags, because a mismatch yields a second
 * React or a second QueryClient at runtime. Ticket #4 will move this module
 * into `@workspace/remote-contract`; until then it is a single root module
 * imported by both Vite configs, and this test pins its shape.
 */

const EXPECTED_SHARED = [
  "react",
  "react-dom",
  "react-router-dom",
  "@refinedev/core",
  "@refinedev/react-router",
  "@tanstack/react-query",
  "i18next",
  "react-i18next",
] as const

describe("shared dependency definition", () => {
  it("declares exactly the agreed singleton packages", () => {
    expect(Object.keys(shared).sort()).toEqual([...EXPECTED_SHARED].sort())
  })

  it("marks every package a singleton with strictVersion disabled", () => {
    for (const name of EXPECTED_SHARED) {
      const entry = shared[name]
      expect(entry.singleton, name).toBe(true)
      expect(entry.strictVersion, name).toBe(false)
    }
  })

  it("uses a caret requiredVersion matching the installed repo range", () => {
    for (const name of EXPECTED_SHARED) {
      expect(shared[name].requiredVersion, name).toMatch(/^\^\d+\.\d+\.\d+$/)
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
      expect(shared[forbidden], forbidden).toBeUndefined()
    }
  })
})

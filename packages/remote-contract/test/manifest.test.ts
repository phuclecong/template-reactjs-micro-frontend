import { describe, expect, it } from "vitest"

import {
  assertManifestExposes,
  exposedPaths,
  missingExposes,
  unexpectedExposes,
  type FederationManifest,
} from "../src/manifest"

/**
 * The federation manifest is the artifact CI checks. These fixtures model the
 * four drift cases the contract must catch: exact match, omitted expose,
 * renamed expose, and undeclared extra expose.
 */
function manifestOf(...paths: string[]): FederationManifest {
  return {
    exposes: paths.map((path) => ({ name: path.replace("./", ""), path })),
  }
}

const TASKS_EXACT = manifestOf("./DashboardPage", "./TasksPage")
const ADMIN_EXACT = manifestOf("./UsersPage", "./RolesPage")

describe("exposedPaths", () => {
  it("returns the paths declared by the manifest", () => {
    expect(exposedPaths(TASKS_EXACT)).toEqual([
      "./DashboardPage",
      "./TasksPage",
    ])
  })

  it("treats a manifest without exposes as empty", () => {
    expect(exposedPaths({})).toEqual([])
  })
})

describe("missingExposes", () => {
  it("is empty when the manifest matches the contract exactly", () => {
    expect(missingExposes("tasks", TASKS_EXACT)).toEqual([])
  })

  it("reports an omitted expose", () => {
    expect(missingExposes("tasks", manifestOf("./DashboardPage"))).toEqual([
      "./TasksPage",
    ])
  })

  it("reports both sides of a renamed expose", () => {
    expect(
      missingExposes("tasks", manifestOf("./DashboardPage", "./TaskPage"))
    ).toEqual(["./TasksPage"])
  })

  it("ignores an extra expose", () => {
    expect(
      missingExposes(
        "admin",
        manifestOf("./UsersPage", "./RolesPage", "./ExtraPage")
      )
    ).toEqual([])
  })
})

describe("unexpectedExposes", () => {
  it("is empty when the manifest matches the contract exactly", () => {
    expect(unexpectedExposes("admin", ADMIN_EXACT)).toEqual([])
  })

  it("reports an undeclared extra expose", () => {
    expect(
      unexpectedExposes(
        "admin",
        manifestOf("./UsersPage", "./RolesPage", "./AuditPage")
      )
    ).toEqual(["./AuditPage"])
  })

  it("reports the renamed side as unexpected", () => {
    expect(
      unexpectedExposes("tasks", manifestOf("./DashboardPage", "./TaskPage"))
    ).toEqual(["./TaskPage"])
  })

  it("ignores a missing expose", () => {
    expect(unexpectedExposes("tasks", manifestOf("./DashboardPage"))).toEqual(
      []
    )
  })
})

describe("assertManifestExposes", () => {
  it("passes when exposes match the contract, even if reordered", () => {
    expect(() =>
      assertManifestExposes(
        "tasks",
        manifestOf("./TasksPage", "./DashboardPage")
      )
    ).not.toThrow()
  })

  it("fails for an omitted expose and names it", () => {
    expect(() =>
      assertManifestExposes("tasks", manifestOf("./DashboardPage"))
    ).toThrow(/missing .*\.\/TasksPage/)
  })

  it("fails for a renamed expose and names both sides", () => {
    expect(() =>
      assertManifestExposes(
        "tasks",
        manifestOf("./DashboardPage", "./TaskPage")
      )
    ).toThrow(/missing .*\.\/TasksPage.*unexpected .*\.\/TaskPage/)
  })

  it("fails for an extra expose and names it", () => {
    expect(() =>
      assertManifestExposes(
        "admin",
        manifestOf("./UsersPage", "./RolesPage", "./AuditPage")
      )
    ).toThrow(/unexpected .*\.\/AuditPage/)
  })
})

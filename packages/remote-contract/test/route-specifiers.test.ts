import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import {
  assertRouteSpecifiers,
  contractModuleSpecifiers,
  literalImportSpecifiers,
  remoteImportSpecifiers,
} from "../src/route-specifiers"

/**
 * The Host loads Remote pages through literal dynamic imports so the Module
 * Federation plugin can analyse them. `REMOTE_CONTRACT` declares the Exposed
 * modules, but a rename in the contract and the Remote's `defineExposes` does
 * not move the Host's literal `import("tasks/TasksPage")`. These tests pin the
 * comparator that closes that gap; the last block runs it against the real
 * route table.
 */

describe("literalImportSpecifiers", () => {
  it("extracts static-literal dynamic imports and ignores computed ones", () => {
    const source = `
      const a = () => import("tasks/TasksPage")
      const b = () => import( "@/routes/login" )
      const c = (name) => import(name)
      const d = () => import(\`tasks/\${name}\`)
      const e = () => import(/* federation */ "admin/UsersPage")
    `

    expect(literalImportSpecifiers(source)).toEqual([
      "tasks/TasksPage",
      "@/routes/login",
      "admin/UsersPage",
    ])
  })

  it("deduplicates repeated specifiers", () => {
    expect(
      literalImportSpecifiers(
        `import("tasks/TasksPage"); import("tasks/TasksPage")`
      )
    ).toEqual(["tasks/TasksPage"])
  })
})

describe("remoteImportSpecifiers", () => {
  it("keeps only specifiers whose first segment is a declared Remote", () => {
    const source = `
      import("@/routes/login")
      import("tasks/TasksPage")
      import("admin/UsersPage")
      import("react-dom/client")
      import("reports/ReportsPage")
    `

    expect(remoteImportSpecifiers(source)).toEqual([
      "tasks/TasksPage",
      "admin/UsersPage",
    ])
  })
})

describe("contractModuleSpecifiers", () => {
  it("derives the expected specifier set from REMOTE_CONTRACT values", () => {
    expect(contractModuleSpecifiers()).toEqual([
      "admin/RolesPage",
      "admin/UsersPage",
      "tasks/DashboardPage",
      "tasks/TasksPage",
    ])
  })
})

describe("assertRouteSpecifiers", () => {
  const matching = `
    export const routeLoaders = {
      "/login": () => import("@/routes/login"),
      "/dashboard": () => import("tasks/DashboardPage"),
      "/tasks": () => import("tasks/TasksPage"),
      "/users": () => import("admin/UsersPage"),
      "/roles": () => import("admin/RolesPage"),
    }
  `

  it("accepts exactly the contract's Remote specifiers", () => {
    expect(() => assertRouteSpecifiers(matching)).not.toThrow()
  })

  it("fails when the Host still imports a renamed Exposed module", () => {
    const renamed = matching.replace(
      'import("tasks/TasksPage")',
      'import("tasks/TaskPage")'
    )

    expect(() => assertRouteSpecifiers(renamed)).toThrow(
      /missing .*tasks\/TasksPage.*unexpected .*tasks\/TaskPage/s
    )
  })

  it("fails when an Exposed module has no Host route", () => {
    const removed = matching.replace(
      '"/roles": () => import("admin/RolesPage"),',
      ""
    )

    expect(() => assertRouteSpecifiers(removed)).toThrow(
      /missing .*admin\/RolesPage/
    )
  })

  it("fails when the Host imports a module the contract does not declare", () => {
    const extra = matching.replace(
      '"/login": () => import("@/routes/login"),',
      '"/login": () => import("@/routes/login"),\n      "/audit": () => import("admin/AuditPage"),'
    )

    expect(() => assertRouteSpecifiers(extra)).toThrow(
      /unexpected .*admin\/AuditPage/
    )
  })
})

describe("the real Host route table", () => {
  const ROUTE_LOADERS = join(
    fileURLToPath(new URL("../../..", import.meta.url)),
    "apps/host/src/routes/route-loaders.ts"
  )

  it("imports exactly the contract's Exposed modules", () => {
    const source = readFileSync(ROUTE_LOADERS, "utf8")
    expect(() => assertRouteSpecifiers(source)).not.toThrow()
  })
})

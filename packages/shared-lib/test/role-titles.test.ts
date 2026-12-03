import { describe, expect, it } from "vitest"

import { formatRoleTitles, roleIdsOf } from "../src/utils/role-titles"

describe("formatRoleTitles", () => {
  it("sorts held Role titles and joins them for display", () => {
    const roles = [
      { id: "rol_member", title: "Member" },
      { id: "rol_admin", title: "Administrator" },
    ]

    expect(formatRoleTitles(roles)).toBe("Administrator, Member")
  })

  it("renders an empty string when no Roles are held", () => {
    expect(formatRoleTitles([])).toBe("")
  })
})

describe("roleIdsOf", () => {
  it("returns every held Role id in held order", () => {
    const roles = [
      { id: "rol_member", title: "Member" },
      { id: "rol_admin", title: "Administrator" },
    ]

    expect(roleIdsOf(roles)).toEqual(["rol_member", "rol_admin"])
  })
})

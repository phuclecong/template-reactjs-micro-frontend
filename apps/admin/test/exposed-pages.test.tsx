// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// The expose's only job is to render the feature body with the contract's
// props. The view itself needs the Host's Refine/QueryClient context, which is
// covered by the moved feature tests; stub it here so this test stays a
// boundary check.
vi.mock("@/pages/users", () => ({
  UsersView: () => <div data-testid="users-view" />,
}))
vi.mock("@/pages/roles", () => ({
  RolesView: () => <div data-testid="roles-view" />,
}))

import UsersPage from "../src/exposed/users-page"
import RolesPage from "../src/exposed/roles-page"

/**
 * The admin Remote's exposed pages are the modules the Host imports as
 * `admin/UsersPage` and `admin/RolesPage`. These tests pin their prop contract:
 * both pages take no props and render their feature body.
 */
describe("admin Remote exposed pages", () => {
  it("renders the Users view with the contract's empty props", () => {
    render(<UsersPage />)

    expect(screen.getByTestId("users-view")).toBeInTheDocument()
  })

  it("renders the Roles view with the contract's empty props", () => {
    render(<RolesPage />)

    expect(screen.getByTestId("roles-view")).toBeInTheDocument()
  })
})

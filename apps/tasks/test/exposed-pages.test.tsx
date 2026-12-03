// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// The expose's only job is to render the feature body with the contract's
// props. The view itself needs the Host's Refine/QueryClient context, which is
// covered by the moved feature tests; stub it here so this test stays a
// boundary check.
vi.mock("@/pages/tasks", () => ({
  TasksView: () => <div data-testid="tasks-view" />,
}))
vi.mock("@/pages/dashboard", () => ({
  DashboardView: ({ liveStatus }: { liveStatus: string }) => (
    <div data-testid="dashboard-view" data-live-status={liveStatus} />
  ),
}))

import DashboardPage from "../src/exposed/dashboard-page"
import TasksPage from "../src/exposed/tasks-page"

/**
 * The tasks Remote's exposed pages are the modules the Host imports as
 * `tasks/TasksPage` and `tasks/DashboardPage`. These tests pin their prop
 * contract: the Tasks page takes no props, and the Dashboard page renders the
 * Host-supplied live status.
 */
describe("tasks Remote exposed pages", () => {
  it("renders the Tasks view with the contract's empty props", () => {
    render(<TasksPage />)

    expect(screen.getByTestId("tasks-view")).toBeInTheDocument()
    expect(document.querySelector('[data-testid="tasks-page"]')).toBeNull()
  })

  it("renders the Dashboard view with the Host-supplied live status", () => {
    render(<DashboardPage liveStatus="live" />)

    expect(screen.getByTestId("dashboard-view")).toHaveAttribute(
      "data-live-status",
      "live"
    )
  })
})

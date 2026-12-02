// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import DashboardPage from "../src/exposed/dashboard-page"
import TasksPage from "../src/exposed/tasks-page"

/**
 * The tasks Remote's exposed pages are the modules the Host imports as
 * `tasks/TasksPage` and `tasks/DashboardPage`. These tests pin their prop
 * contract: the Tasks page takes no props, and the Dashboard page renders the
 * Host-supplied live status.
 */
describe("tasks Remote exposed pages", () => {
  it("renders the Tasks page with the contract's empty props", () => {
    render(<TasksPage />)

    expect(screen.getByTestId("tasks-page")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Tasks" })).toBeInTheDocument()
  })

  it("renders the Host-supplied live status on the Dashboard page", () => {
    render(<DashboardPage liveStatus="live" />)

    expect(screen.getByTestId("dashboard-page")).toHaveAttribute(
      "data-live-status",
      "live"
    )
    expect(screen.getByTestId("dashboard-page")).toHaveTextContent(
      "Live status: live"
    )
  })
})

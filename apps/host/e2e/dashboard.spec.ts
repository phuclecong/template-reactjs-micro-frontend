import { expect, test } from "@playwright/test"

import { login, waitForRemotePage } from "./helpers"

const TASKS_REMOTE_ORIGIN = /localhost:5174\//
const TASKS_REMOTE_ENTRY = /localhost:5174\/remoteEntry\.js/

test("direct load and refresh of /dashboard renders the Remote page in the shell", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  // A fresh document load of the route must fetch the tasks Remote entry and
  // render inside the Host's shell.
  const remoteRequests: string[] = []
  page.on("request", (request) => {
    if (TASKS_REMOTE_ORIGIN.test(request.url()))
      remoteRequests.push(request.url())
  })

  await page.goto("/dashboard")

  await waitForRemotePage(
    page,
    "tasks",
    page.getByRole("heading", { name: "Dashboard", exact: true })
  )
  await expect(page.getByTestId("dashboard-kpi-total")).toBeVisible()
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toContainText("Dashboard")
  await expect
    .poll(() => remoteRequests.some((url) => TASKS_REMOTE_ENTRY.test(url)))
    .toBe(true)

  await page.reload()

  await waitForRemotePage(
    page,
    "tasks",
    page.getByRole("heading", { name: "Dashboard", exact: true })
  )
  await expect(page.getByTestId("dashboard-kpi-total")).toBeVisible()
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
})

test("sidebar navigation keeps the Host shell mounted around /dashboard", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await page.evaluate(() => {
    ;(window as Window & { __shellMarker?: string }).__shellMarker = "kept"
  })

  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Dashboard" })
    .click()
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible()

  // A value written to the live document is wiped by a full navigation, so it
  // proves the shell (and the SPA document) stayed mounted.
  expect(
    await page.evaluate(
      () => (window as Window & { __shellMarker?: string }).__shellMarker
    )
  ).toBe("kept")
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
})

test("locale switching translates the Remote Dashboard text", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  // The language control lives on the Host Settings page; the Remote slice
  // must be registered into the same shared i18next instance.
  await page.goto("/settings")
  await page.getByRole("button", { name: "Tiếng Việt" }).click()
  await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Bảng điều khiển" })
    .click()

  await waitForRemotePage(
    page,
    "tasks",
    page.getByRole("heading", { name: "Bảng điều khiển", exact: true })
  )
  await expect(page.getByText("Tổng số công việc")).toBeVisible()
  await expect(page.getByRole("status")).toHaveText("Trực tiếp")
})

test("dashboard refreshes its Task summary from a Live event", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible()

  const totalKpi = page.getByTestId("dashboard-kpi-total")
  const openKpi = page.getByTestId("dashboard-kpi-open")
  await expect(totalKpi).toBeVisible()
  await expect(openKpi).toBeVisible()

  const totalBefore = Number(await totalKpi.textContent())
  const openBefore = Number(await openKpi.textContent())

  // The stream is open once the pill leaves Connecting….
  await expect(page.getByRole("status")).toHaveText("Live")

  const token = await page.evaluate(() => {
    const raw = sessionStorage.getItem("auth.session")
    return raw ? (JSON.parse(raw) as { token: string }).token : null
  })
  expect(token).toBeTruthy()

  // Mutate through the app's own API from the same tab. The mock publishes the
  // event over the open SSE stream, and the Dashboard refetches its summary.
  const status = await page.evaluate(async (accessToken) => {
    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        title: "Live dashboard probe",
        status: "todo",
      }),
    })
    return response.status
  }, token)
  expect(status).toBe(201)

  await expect(totalKpi).toHaveText(String(totalBefore + 1))
  await expect(openKpi).toHaveText(String(openBefore + 1))
})

test("dashboard chart exposes an accessible text alternative", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await expect(page.getByRole("status")).toHaveText("Live")

  const statusTable = page.getByRole("table", {
    name: "Tasks by status",
  })
  await expect(statusTable).toBeAttached()
  await expect(statusTable.getByRole("row", { name: /To do/ })).toHaveText(
    /To do\s*\d+/
  )

  await expect(
    page.locator("[data-chart] .recharts-bar-rectangle").first()
  ).toBeVisible()
})

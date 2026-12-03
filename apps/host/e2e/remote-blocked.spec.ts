import { expect, test } from "@playwright/test"

import { login, waitForRemoteTable } from "./helpers"

/**
 * Blocked-Remote recovery. Unlike a Host route chunk, a failed Remote entry is
 * loaded by the federation runtime rather than the browser's own route import.
 * This test proves the retry surface recovers in the same document: the shell
 * stays mounted, the window marker survives, and the Tasks table appears after
 * the entry is unblocked — no reload.
 *
 * The lazy helper reloads once after repeated failure. The session marker is
 * seeded so the failure lands directly on the boundary, keeping the assertions
 * deterministic (the unit tests cover the reload itself).
 */
const RELOAD_MARKER = "chunk-reload-attempted"
const TASKS_REMOTE_ENTRY = /localhost:5174\/remoteEntry\.js/
const ADMIN_REMOTE_ENTRY = /localhost:5175\/remoteEntry\.js/

test("a blocked Remote entry shows the retry surface and recovers without a reload", async ({
  page,
}) => {
  // A real sign-in gives the mock API the token it validates; a hand-seeded
  // session would 401 and bounce the route to /login.
  await login(page, "admin@example.com", "adminpass")

  await page.evaluate((marker) => {
    sessionStorage.setItem(marker, "1")
  }, RELOAD_MARKER)

  let documentLoads = 0
  page.on("load", () => {
    documentLoads += 1
  })

  await page.route(TASKS_REMOTE_ENTRY, (route) =>
    route.fulfill({ status: 404, body: "missing remote entry" })
  )

  await page.goto("/tasks", { waitUntil: "domcontentloaded" })

  const retry = page.getByRole("button", { name: "Try again" })
  await expect(retry).toBeVisible()
  await expect(page.getByRole("alert")).toContainText("Something went wrong")

  // The authenticated shell is still usable; the route is not blank.
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
  await expect(
    page.locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
  ).toBeVisible()
  await expect(
    page.locator('[data-slot="table-page-layout"] [data-slot="table"]')
  ).toHaveCount(0)

  // A value written to the live document is wiped by a reload, so it is the
  // evidence that recovery happens in place.
  await page.evaluate(() => {
    ;(
      window as Window & { __blockedRemoteMarker?: string }
    ).__blockedRemoteMarker = String(Math.random())
  })
  const marker = await page.evaluate(
    () =>
      (window as Window & { __blockedRemoteMarker?: string })
        .__blockedRemoteMarker
  )

  await page.unroute(TASKS_REMOTE_ENTRY)

  const retriedRequests: string[] = []
  page.on("request", (request) => {
    if (TASKS_REMOTE_ENTRY.test(request.url()))
      retriedRequests.push(request.url())
  })

  await retry.click()

  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Tasks", exact: true })
  )

  // Same document: the marker survived, only the initial document load ran,
  // and the retry re-fetched the Remote entry.
  expect(
    await page.evaluate(
      () =>
        (window as Window & { __blockedRemoteMarker?: string })
          .__blockedRemoteMarker
    )
  ).toBe(marker)
  expect(documentLoads).toBe(1)
  expect(retriedRequests.length).toBeGreaterThan(0)
})

test("a blocked admin entry shows the retry surface and recovers without a reload", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await page.evaluate((marker) => {
    sessionStorage.setItem(marker, "1")
  }, RELOAD_MARKER)

  let documentLoads = 0
  page.on("load", () => {
    documentLoads += 1
  })

  await page.route(ADMIN_REMOTE_ENTRY, (route) =>
    route.fulfill({ status: 404, body: "missing remote entry" })
  )

  await page.goto("/users", { waitUntil: "domcontentloaded" })

  const retry = page.getByRole("button", { name: "Try again" })
  await expect(retry).toBeVisible()
  await expect(page.getByRole("alert")).toContainText("Something went wrong")

  // The authenticated shell is still usable; the route is not blank.
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
  await expect(
    page.locator('[data-sidebar="menu-button"]', { hasText: "Users" })
  ).toBeVisible()
  await expect(
    page.locator('[data-slot="table-page-layout"] [data-slot="table"]')
  ).toHaveCount(0)

  // A value written to the live document is wiped by a reload, so it is the
  // evidence that recovery happens in place.
  await page.evaluate(() => {
    ;(
      window as Window & { __blockedAdminMarker?: string }
    ).__blockedAdminMarker = String(Math.random())
  })
  const marker = await page.evaluate(
    () =>
      (window as Window & { __blockedAdminMarker?: string })
        .__blockedAdminMarker
  )

  await page.unroute(ADMIN_REMOTE_ENTRY)

  const retriedRequests: string[] = []
  page.on("request", (request) => {
    if (ADMIN_REMOTE_ENTRY.test(request.url()))
      retriedRequests.push(request.url())
  })

  await retry.click()

  await waitForRemoteTable(
    page,
    "admin",
    page.getByRole("textbox", { name: "Search users" })
  )

  expect(
    await page.evaluate(
      () =>
        (window as Window & { __blockedAdminMarker?: string })
          .__blockedAdminMarker
    )
  ).toBe(marker)
  expect(documentLoads).toBe(1)
  expect(retriedRequests.length).toBeGreaterThan(0)
})

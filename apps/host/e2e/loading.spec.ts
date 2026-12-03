import { expect, test } from "@playwright/test"

import { login, waitForTable } from "./helpers"

const SETTINGS_ROUTE_MODULE = /\/src\/routes\/settings\.tsx/
const USERS_ROUTE_MODULE = /\/src\/routes\/users\.tsx/
const REGISTER_ROUTE_MODULE = /\/src\/routes\/register\.tsx/
const TASKS_REMOTE_ORIGIN = /localhost:5174\//
const TASKS_REMOTE_ENTRY = /localhost:5174\/remoteEntry\.js/

const SESSION = JSON.stringify({
  token: "e2e-loading-token",
  user: {
    id: "usr_admin",
    name: "John Doe Admin",
    email: "admin@example.com",
    roles: [{ id: "rol_admin", title: "Administrator", status: "active" }],
  },
})

test("a cold login document fetches no Remote entry; Remote routes load on navigation", async ({
  page,
}) => {
  const routeModuleRequests: string[] = []
  const remoteRequests: string[] = []
  page.on("request", (request) => {
    const url = request.url()
    if (/\/src\/routes\/[a-z]+\.tsx/.test(url)) routeModuleRequests.push(url)
    if (TASKS_REMOTE_ORIGIN.test(url)) remoteRequests.push(url)
  })

  // The startup assertion is scoped to a cold `/login` document. Login now
  // redirects to `/dashboard`, which is served by the tasks Remote, so the
  // Remote entry *is* fetched after authentication.
  await page.goto("/login")
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
  await page.waitForTimeout(1000)
  expect(remoteRequests).toEqual([])

  // The auth screen loads only its own route; register is never fetched.
  expect(
    routeModuleRequests.some((url) => REGISTER_ROUTE_MODULE.test(url))
  ).toBe(false)

  // Signing in lands on the Remote-served Dashboard, so the tasks entry must
  // be requested now.
  await login(page, "admin@example.com", "adminpass")
  await expect(
    page.getByRole("heading", { name: "Dashboard" })
  ).toBeVisible()
  await expect
    .poll(() => remoteRequests.some((url) => TASKS_REMOTE_ENTRY.test(url)))
    .toBe(true)

  // A Host-local page must not fetch Remote assets while idle.
  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  const remoteRequestsBeforeIdle = remoteRequests.length
  await page.waitForTimeout(1000)
  expect(remoteRequests.length).toBe(remoteRequestsBeforeIdle)

  // Settling on a Host-local page does not warm the Users route chunk.
  expect(routeModuleRequests.some((url) => USERS_ROUTE_MODULE.test(url))).toBe(
    false
  )

  // Hovering the Tasks link is the intent signal that warms the Remote.
  const remoteRequestsBeforeHover = remoteRequests.length
  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
    .hover()
  await expect
    .poll(() => remoteRequests.length)
    .toBeGreaterThan(remoteRequestsBeforeHover)

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
    .click()
  await expect(page).toHaveURL(/\/tasks$/)
  await waitForTable(page)

  // Visiting the Remote route does not warm the Host-local Users chunk.
  expect(routeModuleRequests.some((url) => USERS_ROUTE_MODULE.test(url))).toBe(
    false
  )

  // Hovering the Users link is the intent signal that warms its chunk.
  await page.getByRole("link", { name: "Users" }).hover()
  await expect
    .poll(() =>
      routeModuleRequests.some((url) => USERS_ROUTE_MODULE.test(url))
    )
    .toBe(true)

  await page.getByRole("link", { name: "Users" }).click()
  await waitForTable(page)
})

test("a cold route load shows the page skeleton, never a blank shell", async ({
  page,
}) => {
  // Seed the session before the app modules read sessionStorage.
  await page.addInitScript((session) => {
    sessionStorage.setItem("auth.session", session)
  }, SESSION)

  // Hold the route chunk so the Suspense fallback has time to paint.
  await page.route(SETTINGS_ROUTE_MODULE, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })

  await page.goto("/settings", { waitUntil: "domcontentloaded" })

  // The shell frame and a translated loading status are visible while the
  // chunk is in flight. The skeleton exposes no table semantics of its own.
  await expect(page.getByRole("status").first()).toBeVisible()
  await expect(page.getByRole("status").first()).toHaveText("Loading…")
  await expect(page.getByRole("table")).toHaveCount(0)

  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
})

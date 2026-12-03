import { expect, test } from "@playwright/test"

import { login, waitForTable } from "./helpers"

const SETTINGS_ROUTE_MODULE = /\/src\/routes\/settings\.tsx/
const REGISTER_ROUTE_MODULE = /\/src\/routes\/register\.tsx/
const TASKS_REMOTE_ORIGIN = /localhost:5174\//
const TASKS_REMOTE_ENTRY = /localhost:5174\/remoteEntry\.js/
const ADMIN_REMOTE_ORIGIN = /localhost:5175\//
const ADMIN_REMOTE_ENTRY = /localhost:5175\/remoteEntry\.js/

const SESSION = JSON.stringify({
  token: "e2e-loading-token",
  user: {
    id: "usr_admin",
    name: "John Doe Admin",
    email: "admin@example.com",
    roles: [{ id: "rol_admin", title: "Administrator", status: "active" }],
  },
})

test("remote routes load on intent only, never at startup or while idle", async ({
  page,
}) => {
  // This spec deliberately spends idle time on two documents and then walks
  // both Remote intent paths; keep it above the default 30s under full-suite
  // parallelism.
  test.setTimeout(60_000)

  const routeModuleRequests: string[] = []
  const tasksRequests: string[] = []
  const adminRequests: string[] = []
  page.on("request", (request) => {
    const url = request.url()
    if (/\/src\/routes\/[a-z]+\.tsx/.test(url)) routeModuleRequests.push(url)
    if (TASKS_REMOTE_ORIGIN.test(url)) tasksRequests.push(url)
    if (ADMIN_REMOTE_ORIGIN.test(url)) adminRequests.push(url)
  })

  // Scope "no Remote entry at startup" to the cold auth document. After
  // sign-in the app lands on `/dashboard`, which is (or will become) a tasks
  // Remote page, so a tasks request after login is legitimate; the admin
  // Remote must stay cold until its own route is intended.
  await page.goto("/login")
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()

  // The auth screen loads only its own route; register is never fetched.
  expect(
    routeModuleRequests.some((url) => REGISTER_ROUTE_MODULE.test(url))
  ).toBe(false)

  // Idle on the cold document: neither Remote origin is touched.
  await page.waitForTimeout(1000)
  expect(tasksRequests).toEqual([])
  expect(adminRequests).toEqual([])

  await login(page, "admin@example.com", "adminpass")

  // Settling on the Dashboard does not warm the admin Remote, Users, or
  // Settings.
  await page.waitForTimeout(1000)
  expect(adminRequests).toEqual([])
  expect(
    routeModuleRequests.some((url) => SETTINGS_ROUTE_MODULE.test(url))
  ).toBe(false)

  // Hovering the Tasks link is the intent signal that warms the tasks Remote.
  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
    .hover()
  await expect
    .poll(() => tasksRequests.some((url) => TASKS_REMOTE_ENTRY.test(url)))
    .toBe(true)

  // Hovering the Users link is the intent signal that warms the admin Remote.
  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Users" })
    .hover()
  await expect
    .poll(() => adminRequests.some((url) => ADMIN_REMOTE_ENTRY.test(url)))
    .toBe(true)

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Users" })
    .click()
  await expect(page).toHaveURL(/\/users$/)
  await waitForTable(page)

  // Visiting the Remote routes does not warm the Host-local Settings chunk.
  await page.waitForTimeout(1000)
  expect(
    routeModuleRequests.some((url) => SETTINGS_ROUTE_MODULE.test(url))
  ).toBe(false)

  // Hovering the Settings link is the intent signal that warms its chunk.
  await page.getByRole("link", { name: "Settings" }).hover()
  await expect
    .poll(() =>
      routeModuleRequests.some((url) => SETTINGS_ROUTE_MODULE.test(url))
    )
    .toBe(true)

  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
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

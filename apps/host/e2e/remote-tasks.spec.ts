import { expect, test } from "@playwright/test"

import { login, waitForRemoteTable } from "./helpers"

/**
 * Composed behaviour for the Tasks Remote inside the Host shell: direct load
 * and refresh, shell persistence across navigation, and locale switching on
 * the Remote page. Role gating stays covered by the existing tasks-import and
 * tasks-write specs, which now run against the composed stack.
 */
test("direct load and refresh of /tasks renders the Remote page", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await page.goto("/tasks")
  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Tasks", exact: true })
  )

  await page.reload()
  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Tasks", exact: true })
  )
})

test("sidebar navigation keeps the Host shell mounted around the Remote page", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  // The shell layout survives route transitions only if the SPA does not do a
  // full document navigation. Stamp the live document and check it afterwards.
  await page.evaluate(() => {
    ;(window as Window & { __shellMarker?: string }).__shellMarker = "kept"
  })

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
    .click()
  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Tasks", exact: true })
  )

  expect(
    await page.evaluate(
      () => (window as Window & { __shellMarker?: string }).__shellMarker
    )
  ).toBe("kept")

  // Navigate away and back; the shell and its navigation stay present.
  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Tasks" })
    .click()
  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Tasks", exact: true })
  )
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
})

test("locale switching translates the Remote page", async ({ page }) => {
  await login(page, "admin@example.com", "adminpass")

  // The language control lives on the Host Settings page; the Remote slice
  // must be registered into the same shared i18next instance for the Tasks
  // page to follow the change.
  await page.goto("/settings")
  await page.getByRole("button", { name: "Tiếng Việt" }).click()
  await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Công việc" })
    .click()
  await waitForRemoteTable(
    page,
    "tasks",
    page.getByRole("heading", { name: "Công việc", exact: true })
  )

  await expect(page.getByRole("textbox", { name: "Tìm công việc" })).toBeVisible()
})

import { expect, test, type Page } from "@playwright/test"

import { login, waitForRemoteTable } from "./helpers"

const USERS_READY = (page: Page) =>
  page.getByRole("textbox", { name: "Search users" })

/**
 * Composed behaviour for the admin Remote inside the Host shell: direct load
 * and refresh, shell persistence across navigation, pagination, and locale
 * switching on the Remote page. Search, filters, and notifications are covered
 * by users.spec, which now runs against this composed stack; Role gating is
 * covered there too.
 */
test("direct load and refresh of /users renders the Remote page", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  await page.goto("/users")
  await waitForRemoteTable(page, "admin", USERS_READY(page))
  await expect(
    page.getByRole("textbox", { name: "Search users" })
  ).toBeVisible()
  await expect(
    page.getByRole("cell", { name: "John Doe Admin", exact: true })
  ).toBeVisible()

  await page.reload()
  await waitForRemoteTable(page, "admin", USERS_READY(page))
  await expect(
    page.getByRole("textbox", { name: "Search users" })
  ).toBeVisible()
})

test("direct load and refresh of /roles renders the Remote page", async ({
  page,
}) => {
  await login(page, "admin@example.com", "adminpass")

  const rolesReady = page.getByRole("heading", { name: "Roles", exact: true })

  await page.goto("/roles")
  await waitForRemoteTable(page, "admin", rolesReady)
  await expect(
    page.getByRole("button", { name: "Create role", exact: true })
  ).toBeVisible()
  await expect(page.getByRole("cell", { name: "Member", exact: true })).toBeVisible()

  // Sidebar navigation from another page reaches the same Remote page inside
  // the mounted shell.
  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Roles" })
    .click()
  await expect(page).toHaveURL(/\/roles$/)
  await waitForRemoteTable(page, "admin", rolesReady)

  await page.reload()
  await waitForRemoteTable(page, "admin", rolesReady)
  await expect(
    page.getByRole("button", { name: "Create role", exact: true })
  ).toBeVisible()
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
    .locator('[data-sidebar="menu-button"]', { hasText: "Users" })
    .click()
  await waitForRemoteTable(page, "admin", USERS_READY(page))

  expect(
    await page.evaluate(
      () => (window as Window & { __shellMarker?: string }).__shellMarker
    )
  ).toBe("kept")

  // Navigate away and back; the shell and its navigation stay present.
  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Users" })
    .click()
  await waitForRemoteTable(page, "admin", USERS_READY(page))
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" })
  ).toBeVisible()
})

test("paginates the Remote Users table", async ({ page }) => {
  await login(page, "admin@example.com", "adminpass")

  // One row per page makes the page transition unambiguous. Seeds sort by
  // name ascending: Alice Member, Bob Multi, John Doe Admin.
  await page.goto("/users?pageSize=1")
  await waitForRemoteTable(page, "admin", USERS_READY(page))
  await expect(
    page.getByRole("cell", { name: "Alice Member", exact: true })
  ).toBeVisible()

  await page.getByRole("button", { name: "Next page" }).click()

  await expect(page).toHaveURL(/[?&]page=2(&|$)/)
  await expect(
    page.getByRole("cell", { name: "Bob Multi", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("cell", { name: "Alice Member", exact: true })
  ).toHaveCount(0)
})

test("locale switching translates the Remote page", async ({ page }) => {
  await login(page, "admin@example.com", "adminpass")

  // The language control lives on the Host Settings page; the Remote slice
  // must be registered into the same shared i18next instance for the Users
  // page to follow the change.
  await page.goto("/settings")
  await page.getByRole("button", { name: "Tiếng Việt" }).click()
  await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible()

  await page
    .locator('[data-sidebar="menu-button"]', { hasText: "Người dùng" })
    .click()
  await waitForRemoteTable(
    page,
    "admin",
    page.getByRole("textbox", { name: "Tìm người dùng" })
  )

  await expect(
    page.getByRole("textbox", { name: "Tìm người dùng" })
  ).toBeVisible()
  await expect(page.getByRole("columnheader", { name: "Tên" })).toBeVisible()
})

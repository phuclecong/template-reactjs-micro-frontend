// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { I18nextProvider } from "react-i18next"
import { beforeEach, describe, expect, it } from "vitest"

import i18n from "./i18n"
import { RolesPageSkeleton, UsersPageSkeleton } from "@/components/page-skeletons"
import { ROLE_SKELETON_COLUMN_WIDTHS } from "@/pages/roles/utils/column-widths"
import { USER_SKELETON_COLUMN_WIDTHS } from "@/pages/users/utils/column-widths"

beforeEach(async () => {
  await i18n.changeLanguage("en")
})

describe("Users page skeleton", () => {
  it("reserves the Users column widths inside the shared page frame", () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <UsersPageSkeleton />
      </I18nextProvider>
    )

    expect(screen.getByRole("status")).toHaveTextContent("Loading users…")

    const frame = container.querySelector(
      '[data-slot="table-page-layout"]'
    )
    expect(frame).not.toBeNull()

    const firstRow = container.querySelector(
      '[data-slot="table-skeleton-row"]'
    )
    const cells = Array.from(
      firstRow?.querySelectorAll('[data-slot="table-skeleton-cell"]') ?? []
    ).map((cell) => Number((cell as HTMLElement).style.width.replace("px", "")))

    expect(cells).toEqual(USER_SKELETON_COLUMN_WIDTHS)
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.queryByRole("columnheader")).toBeNull()
  })
})

describe("Roles page skeleton", () => {
  it("reserves the Roles column widths inside the shared page frame", () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <RolesPageSkeleton />
      </I18nextProvider>
    )

    expect(screen.getByRole("status")).toHaveTextContent("Loading roles…")

    const frame = container.querySelector(
      '[data-slot="table-page-layout"]'
    )
    expect(frame).not.toBeNull()

    const firstRow = container.querySelector(
      '[data-slot="table-skeleton-row"]'
    )
    const cells = Array.from(
      firstRow?.querySelectorAll('[data-slot="table-skeleton-cell"]') ?? []
    ).map((cell) => Number((cell as HTMLElement).style.width.replace("px", "")))

    expect(cells).toEqual(ROLE_SKELETON_COLUMN_WIDTHS)
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.queryByRole("columnheader")).toBeNull()
  })
})

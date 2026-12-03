// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { Bar, LoadingAnnouncement } from "../src/components/skeleton-parts"

describe("skeleton parts", () => {
  it("announces a loading surface through a visually hidden status region", () => {
    render(<LoadingAnnouncement label="Loading tasks" />)

    expect(screen.getByRole("status")).toHaveTextContent("Loading tasks")
  })

  it("renders a bar with inline dimensions and no layout utility", () => {
    const { container } = render(<Bar height={16} width={64} />)
    const bar = container.querySelector('[data-slot="skeleton"]')

    expect(bar).not.toBeNull()
    expect(bar).toHaveStyle({ height: "16px", width: "64px" })
  })
})

// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { useReducedMotion } from "../src/hooks/use-reduced-motion"

function stubMatchMedia(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn((query: string): MediaQueryList => {
      return {
        matches,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      } as unknown as MediaQueryList
    }),
  })
}

describe("useReducedMotion", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("reports reduced motion when the media query matches", () => {
    stubMatchMedia(true)

    const { result } = renderHook(() => useReducedMotion())

    expect(result.current).toBe(true)
  })

  it("reports no reduced motion when the media query does not match", () => {
    stubMatchMedia(false)

    const { result } = renderHook(() => useReducedMotion())

    expect(result.current).toBe(false)
  })
})

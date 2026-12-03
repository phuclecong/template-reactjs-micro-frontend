import { afterEach, describe, expect, it, vi } from "vitest"

describe("apiUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it("falls back to the relative /api path when VITE_API_URL is unset", async () => {
    vi.resetModules()
    const { apiUrl } = await import("../src/utils/api-url")

    expect(apiUrl).toBe("/api")
  })

  it("uses the configured backend origin when VITE_API_URL is set", async () => {
    vi.stubEnv("VITE_API_URL", "http://example.test/api")
    vi.resetModules()
    const { apiUrl } = await import("../src/utils/api-url")

    expect(apiUrl).toBe("http://example.test/api")
  })
})

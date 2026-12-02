// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const STORAGE_KEY = "observability.session"
// The package shares one id per tab through a well-known global property so
// independently bundled copies agree even when storage access throws.
const GLOBAL_SESSION_KEY = Symbol.for("observability.analytics-session-id")

async function loadSession() {
  return import("../src/index")
}

beforeEach(() => {
  vi.resetModules()
  sessionStorage.clear()
  delete (globalThis as unknown as Record<symbol, unknown>)[GLOBAL_SESSION_KEY]
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("getAnalyticsSessionId", () => {
  it("creates an id and persists it under observability.session", async () => {
    const { getAnalyticsSessionId } = await loadSession()

    const id = getAnalyticsSessionId()

    expect(id).toMatch(/[0-9a-z-]{8,}/i)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe(id)
    expect(getAnalyticsSessionId()).toBe(id)
  })

  it("reuses an id already in session storage", async () => {
    sessionStorage.setItem(STORAGE_KEY, "existing-id")
    const { getAnalyticsSessionId } = await loadSession()

    expect(getAnalyticsSessionId()).toBe("existing-id")
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe("existing-id")
  })

  it("falls back to module memory when storage access throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage denied")
    })
    const { getAnalyticsSessionId } = await loadSession()

    const first = getAnalyticsSessionId()

    expect(first).toBeTruthy()
    expect(getAnalyticsSessionId()).toBe(first)
  })

  it("shares one id across package copies through globalThis when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage denied")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage denied")
    })

    const first = (await loadSession()).getAnalyticsSessionId()

    // A second independently bundled copy resolves its own module cache.
    vi.resetModules()
    const second = (await loadSession()).getAnalyticsSessionId()

    expect(first).toBeTruthy()
    expect(second).toBe(first)
  })

  it("never reads or writes auth.session", async () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem")
    const setItem = vi.spyOn(Storage.prototype, "setItem")
    const { getAnalyticsSessionId } = await loadSession()

    getAnalyticsSessionId()

    for (const [key] of getItem.mock.calls) {
      expect(key).not.toBe("auth.session")
    }
    for (const [key] of setItem.mock.calls) {
      expect(key).not.toBe("auth.session")
    }
  })
})

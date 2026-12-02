import i18n from "i18next"
import { beforeAll, describe, expect, it } from "vitest"

/**
 * The tasks Remote must register its translation slice into the Host-owned
 * i18next instance instead of initializing its own engine. Initializing here
 * mirrors the Host in production; the import under test is the same module the
 * exposed page loads.
 */
beforeAll(async () => {
  await i18n.init({
    lng: "en",
    fallbackLng: "en",
    resources: { en: { translation: {} }, vi: { translation: {} } },
  })
  await import("../src/i18n")
})

describe("tasks Remote i18n slice", () => {
  it("registers the harness slice for en and vi on the shared instance", () => {
    const en = i18n.getResourceBundle("en", "translation") as {
      harness?: { title?: string; createSuccess?: string }
    }
    const vi = i18n.getResourceBundle("vi", "translation") as {
      harness?: { title?: string; createSuccess?: string }
    }

    expect(en.harness?.title).toBe("Module Federation harness")
    expect(en.harness?.createSuccess).toBe("Harness task created")
    expect(vi.harness?.title).toBe("Bộ khung Module Federation")
    expect(vi.harness?.createSuccess).toBe("Đã tạo công việc thử nghiệm")
  })
})

import { createInstance } from "i18next"
import { describe, expect, it } from "vitest"

import { registerTranslationSlice } from "../src/i18n/register-translation-slice"

/**
 * Each Remote registers its own translation slice into the Host's shared
 * i18next singleton. The Host may not have finished initializing when a Remote
 * exposes module first evaluates, so the helper waits for `initialized`; it
 * must never call `init` itself and must not register twice.
 */
const SLICE = {
  en: { tasks: { title: "Tasks" } },
  vi: { tasks: { title: "Công việc" } },
}

describe("registerTranslationSlice", () => {
  it("waits for initialization, then registers both locales", async () => {
    const i18n = createInstance()

    registerTranslationSlice(i18n, SLICE)

    await i18n.init({ lng: "en" })

    expect(i18n.t("tasks.title")).toBe("Tasks")
    await i18n.changeLanguage("vi")
    expect(i18n.t("tasks.title")).toBe("Công việc")
  })

  it("registers immediately when i18next is already initialized", async () => {
    const i18n = createInstance()
    await i18n.init({ lng: "en" })

    registerTranslationSlice(i18n, SLICE)

    expect(i18n.getResourceBundle("en", "translation")).toEqual(SLICE.en)
    expect(i18n.getResourceBundle("vi", "translation")).toEqual(SLICE.vi)
  })

  it("deep-merges without overwriting the Host's own keys", async () => {
    const i18n = createInstance()
    await i18n.init({
      lng: "en",
      resources: { en: { translation: { common: { save: "Save" } } } },
    })

    registerTranslationSlice(i18n, SLICE)

    expect(i18n.t("common.save")).toBe("Save")
    expect(i18n.t("tasks.title")).toBe("Tasks")
  })

  it("does not initialize the engine", () => {
    const i18n = createInstance()

    registerTranslationSlice(i18n, SLICE)

    expect(i18n.isInitialized).not.toBe(true)
  })
})

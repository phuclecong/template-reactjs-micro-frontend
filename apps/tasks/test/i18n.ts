import { createInstance } from "i18next"
import { initReactI18next } from "react-i18next"

import { en } from "../src/i18n/en"
import { vi } from "../src/i18n/vi"
import { sharedEn, sharedVi } from "./i18n-shared"

/**
 * Isolated i18next instance for the Remote's unit tests.
 *
 * It is a fresh `createInstance`, not the shared singleton the Host owns, so a
 * test can change language without leaking into another test file. Resources
 * are the Remote's own slices plus a local test-only fixture for the shared
 * keys its shared-lib components assert. It never imports Host source.
 */
const i18n = createInstance()

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: { ...sharedEn, ...en } },
    vi: { translation: { ...sharedVi, ...vi } },
  },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})

export default i18n

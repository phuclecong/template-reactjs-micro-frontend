import { createInstance } from "i18next"
import { initReactI18next } from "react-i18next"

/**
 * Test-only i18next instance for shared-lib components. It is deliberately
 * isolated from the Host engine: the package never imports app source, and the
 * tests only assert the shared keys the moved components render.
 */
const resources = {
  en: {
    translation: {
      error: {
        title: "Something went wrong",
        body: "An unexpected error occurred. Please try again.",
        retry: "Try again",
      },
    },
  },
}

const i18n = createInstance()

void i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})

export default i18n

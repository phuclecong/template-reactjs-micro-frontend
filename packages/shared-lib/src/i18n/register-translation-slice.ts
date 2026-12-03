import type { ResourceLanguage } from "i18next"

/**
 * A Remote's own translation catalogues, one per supported locale.
 */
export interface TranslationSlice {
  en: ResourceLanguage
  vi: ResourceLanguage
}

/**
 * The slice of i18next this helper needs. A structural type avoids coupling
 * the package to one physical copy of i18next's generic-heavy `i18n` type:
 * pnpm can resolve a different `i18next` type build for a workspace package
 * and an app, and the two are not assignable to each other even though the
 * runtime object is the same singleton.
 */
export interface TranslationRegistry {
  readonly isInitialized: boolean
  addResourceBundle(
    lng: string,
    ns: string,
    resources: ResourceLanguage,
    deep?: boolean,
    overwrite?: boolean
  ): unknown
  on(event: "initialized", listener: () => void): unknown
}

/**
 * Registers a Remote's translation slices into the i18next singleton the Host
 * initialized.
 *
 * A Remote must never call `i18n.init`: the Host owns the engine, default
 * locale, persistence, and `languageChanged` wiring (ADR-0004). If the expose
 * module evaluates before the Host has finished initializing, registration
 * waits for the `initialized` event. `deep` and `overwrite` let a hot-reloaded
 * expose replace its own keys without disturbing the Host's shared slices.
 */
export function registerTranslationSlice(
  i18n: TranslationRegistry,
  slice: TranslationSlice
): void {
  const register = (): void => {
    i18n.addResourceBundle("en", "translation", slice.en, true, true)
    i18n.addResourceBundle("vi", "translation", slice.vi, true, true)
  }

  if (i18n.isInitialized) {
    register()
  } else {
    i18n.on("initialized", register)
  }
}

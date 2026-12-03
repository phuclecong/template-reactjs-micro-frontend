import i18n from "i18next"

import { en } from "./i18n/en"
import { vi } from "./i18n/vi"

/**
 * Registers the admin Remote's translation slice into the i18next singleton
 * the Host initialized. This module is imported by the exposed pages, so the
 * slices are in the expose graph and available before the page renders.
 *
 * The Remote never calls `init`: the Host owns the engine, default locale,
 * persistence, and `languageChanged` wiring (ADR-0004). Because i18next only
 * exposes `addResourceBundle` after `init`, registration waits for the
 * `initialized` event when the Host has not finished starting yet. That also
 * keeps this module safe to import from an isolated unit test without
 * initializing the singleton. `deep` and `overwrite` let a hot-reloaded expose
 * replace its own keys without disturbing the Host's shared slices.
 */
function registerAdminSlices(): void {
  i18n.addResourceBundle("en", "translation", en, true, true)
  i18n.addResourceBundle("vi", "translation", vi, true, true)
}

if (i18n.isInitialized) {
  registerAdminSlices()
} else {
  i18n.on("initialized", registerAdminSlices)
}

export default i18n

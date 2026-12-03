import i18n from "i18next"

import { registerTranslationSlice } from "@workspace/shared-lib/i18n/register-translation-slice"
import { en } from "./i18n/en"
import { vi } from "./i18n/vi"

/**
 * Registers the admin Remote's translation slice into the i18next singleton
 * the Host initialized. This module is imported by the exposed pages, so the
 * slices are in the expose graph and available before the page renders.
 * `registerTranslationSlice` owns the `initialized` guard and the deep,
 * overwrite merge; see its module docs.
 */
registerTranslationSlice(i18n, { en, vi })

export default i18n

const STORAGE_KEY = "observability.session"

/**
 * Well-known property key for the tab id. `Symbol.for` resolves through the
 * global symbol registry, so independently bundled copies of this package
 * (Host and every Remote) read and write the same slot. That keeps one
 * Analytics session per tab even when they cannot share module memory or
 * session storage.
 */
const GLOBAL_SESSION_KEY = Symbol.for("observability.analytics-session-id")

type GlobalSessionStore = Record<symbol, unknown>

function readGlobalSessionId(): string | undefined {
  const shared = (globalThis as unknown as GlobalSessionStore)[GLOBAL_SESSION_KEY]
  return typeof shared === "string" && shared.length > 0 ? shared : undefined
}

function writeGlobalSessionId(id: string): void {
  try {
    ;(globalThis as unknown as GlobalSessionStore)[GLOBAL_SESSION_KEY] = id
  } catch {
    // A locked-down realm still keeps the per-copy module cache.
  }
}

/**
 * Resolved once per page lifetime: from session storage when possible, or
 * module memory when storage is unavailable. It is anonymous by construction:
 * never derived from auth state.
 */
let cachedSessionId: string | undefined

function remember(id: string): string {
  cachedSessionId = id
  writeGlobalSessionId(id)
  return id
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Returns the Analytics session id for this tab, creating and persisting it on
 * first use. A reload keeps the id; a new tab gets a new one. If storage access
 * throws, the id lives in module memory for the page lifetime.
 */
export function getAnalyticsSessionId(): string {
  if (cachedSessionId !== undefined) return cachedSessionId

  // Another bundle copy of this package may already own this tab's id.
  const shared = readGlobalSessionId()
  if (shared !== undefined) {
    cachedSessionId = shared
    return shared
  }

  try {
    const existing = sessionStorage.getItem(STORAGE_KEY)
    if (existing) return remember(existing)
  } catch {
    return remember(createSessionId())
  }

  const created = createSessionId()
  try {
    sessionStorage.setItem(STORAGE_KEY, created)
  } catch {
    // Storage became unavailable; the id still lives in memory and globally.
  }
  return remember(created)
}

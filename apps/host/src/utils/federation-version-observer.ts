import { SHARED_DEPENDENCIES } from "@workspace/remote-contract"
import { track } from "@workspace/observability"

/**
 * Lazy, non-fatal shared-dependency version observation.
 *
 * After a Remote module load resolves, the Module Federation runtime has
 * registered that Remote's shared providers into the global share scope. Two
 * deployments can still register different versions of a shared singleton
 * (`strictVersion: false` deliberately keeps that non-fatal). This module
 * compares the versions in `globalThis.__FEDERATION__.__SHARE__` against the
 * contract's shared dependencies and emits one
 * `federation.version_mismatch` event per dependency that has more than one
 * registered version.
 *
 * It is called from the Host route loader after `import("<remote>/<Module>")`
 * resolves, so it never runs at startup and never fetches anything: the share
 * scope is already in memory. A missing Exposed module remains the only hard
 * failure; the comparison is best-effort and cannot block or fail navigation.
 */

export type VersionMismatch = {
  dependency: string
  versions: string[]
}

export type VersionMismatchEvent = {
  event: "federation.version_mismatch"
  data: {
    remote: string
    dependency: string
    versions: string[]
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

/**
 * Pure detector. `share` is the `GlobalShareScopeMap` shape:
 * `{ [instance]: { [scope]: { [package]: { [version]: Shared } } } }`.
 * Malformed entries are ignored rather than thrown, because this observes a
 * runtime global that a federation upgrade may reshape.
 */
export function findVersionMismatches(
  share: unknown,
  dependencies: readonly string[]
): VersionMismatch[] {
  if (!isRecord(share)) return []

  const versionsByDependency = new Map<string, Set<string>>()
  for (const dependency of dependencies) {
    versionsByDependency.set(dependency, new Set())
  }

  for (const instanceShare of Object.values(share)) {
    if (!isRecord(instanceShare)) continue
    for (const scope of Object.values(instanceShare)) {
      if (!isRecord(scope)) continue
      for (const dependency of dependencies) {
        const registered = scope[dependency]
        if (!isRecord(registered)) continue

        const versions = versionsByDependency.get(dependency)
        if (!versions) continue

        for (const [versionKey, shared] of Object.entries(registered)) {
          const version =
            isRecord(shared) && typeof shared.version === "string"
              ? shared.version
              : versionKey
          if (version) versions.add(version)
        }
      }
    }
  }

  return dependencies
    .map((dependency) => ({
      dependency,
      versions: [...(versionsByDependency.get(dependency) ?? [])].sort(),
    }))
    .filter((mismatch) => mismatch.versions.length > 1)
}

/** The event payload for one mismatch, in `entity.action` form. */
export function versionMismatchEvent(
  remote: string,
  mismatch: VersionMismatch
): VersionMismatchEvent {
  return {
    event: "federation.version_mismatch",
    data: {
      remote,
      dependency: mismatch.dependency,
      versions: mismatch.versions,
    },
  }
}

const observedRemotes = new Set<string>()

/** Clears the once-per-Remote guard. Intended for tests and HMR. */
export function resetFederationVersionObserver(): void {
  observedRemotes.clear()
}

function readGlobalShareScope(): unknown {
  const federation = (globalThis as { __FEDERATION__?: unknown }).__FEDERATION__
  if (!isRecord(federation)) return undefined
  return federation.__SHARE__
}

/**
 * Compares the contract's shared dependencies once per Remote. Must be called
 * without awaiting (or via `void`) so it cannot delay navigation.
 */
export function observeFederationVersionMismatches(remote: string): void {
  if (observedRemotes.has(remote)) return

  const share = readGlobalShareScope()
  // Before the first Remote load there is no share scope to inspect; leave the
  // Remote unmarked so the first real navigation can still check it.
  if (share === undefined) return
  observedRemotes.add(remote)

  try {
    const mismatches = findVersionMismatches(
      share,
      Object.keys(SHARED_DEPENDENCIES)
    )
    for (const mismatch of mismatches) {
      const { event, data } = versionMismatchEvent(remote, mismatch)
      try {
        track(event, data)
      } catch {
        // Observability must never break a navigation.
      }
    }
  } catch {
    // A reshaped runtime scope is not a navigation failure.
  }
}

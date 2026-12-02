import { REMOTE_CONTRACT, type RemoteName } from "./index"

/**
 * The subset of a built `mf-manifest.json` this contract checks. The Module
 * Federation plugin emits `exposes: [{ name, path, assets }]`; only the
 * exposed path identifies the module.
 */
export interface FederationExpose {
  name?: string
  path: string
}

export interface FederationManifest {
  exposes?: FederationExpose[]
}

/** Every exposed path the manifest advertises. */
export function exposedPaths(manifest: FederationManifest): string[] {
  return (manifest.exposes ?? []).map((expose) => expose.path)
}

function contractExposes(remote: RemoteName): string[] {
  return Object.keys(REMOTE_CONTRACT[remote])
}

/** Exposed paths the contract requires but the manifest omits. */
export function missingExposes(
  remote: RemoteName,
  manifest: FederationManifest
): string[] {
  const actual = new Set(exposedPaths(manifest))
  return contractExposes(remote).filter((path) => !actual.has(path))
}

/** Exposed paths the manifest advertises but the contract does not declare. */
export function unexpectedExposes(
  remote: RemoteName,
  manifest: FederationManifest
): string[] {
  const expected = new Set(contractExposes(remote))
  return exposedPaths(manifest).filter((path) => !expected.has(path))
}

/**
 * Throws unless the manifest exposes exactly the contract's keys for `remote`.
 * Reordering the `exposes` array is allowed.
 */
export function assertManifestExposes(
  remote: RemoteName,
  manifest: FederationManifest
): void {
  const missing = missingExposes(remote, manifest)
  const unexpected = unexpectedExposes(remote, manifest)
  if (missing.length === 0 && unexpected.length === 0) return

  const problems: string[] = []
  if (missing.length > 0) problems.push(`missing ${missing.join(", ")}`)
  if (unexpected.length > 0) {
    problems.push(`unexpected ${unexpected.join(", ")}`)
  }

  throw new Error(
    `Federation manifest for "${remote}" does not match the contract: ${problems.join("; ")}`
  )
}

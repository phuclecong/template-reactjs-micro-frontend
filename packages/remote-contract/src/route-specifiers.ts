import { REMOTE_CONTRACT, REMOTE_NAMES, type RemoteName } from "./index"

/**
 * Reconciles the Host's literal Remote imports with `REMOTE_CONTRACT`.
 *
 * The Host must use a string literal `import("<remote>/<Module>")` so the
 * Module Federation plugin can analyse and rewrite it. A rename in
 * `REMOTE_CONTRACT` and the Remote's `defineExposes()` still typechecks, but it
 * does not move the Host's literal specifier. This guard compares the two sets
 * and fails CI before a user sees a missing module.
 *
 * Remote specifiers are identified by their first path segment: a specifier
 * such as `tasks/TasksPage` belongs to the declared Remote `tasks`. Local
 * aliases (`@/...`) and bare packages (`react-dom/client`) are ignored.
 */

export type RemoteContract = Partial<
  Record<RemoteName, Record<string, string>>
>

const LITERAL_IMPORT = /\bimport\s*\(\s*(?:\/\*[\s\S]*?\*\/\s*)?["']([^"']+)["']/g

/** Every literal dynamic-import specifier, in source order, deduplicated. */
export function literalImportSpecifiers(source: string): string[] {
  const specifiers: string[] = []
  const seen = new Set<string>()

  for (const match of source.matchAll(LITERAL_IMPORT)) {
    const specifier = match[1]
    if (!specifier || seen.has(specifier)) continue
    seen.add(specifier)
    specifiers.push(specifier)
  }

  return specifiers
}

/** Literal specifiers whose first segment names a declared Remote. */
export function remoteImportSpecifiers(
  source: string,
  remoteNames: readonly string[] = REMOTE_NAMES
): string[] {
  const remotes = new Set(remoteNames)
  return literalImportSpecifiers(source).filter((specifier) => {
    const [remote] = specifier.split("/")
    return remote !== undefined && remotes.has(remote)
  })
}

/** The `"<remote>/<Module>"` specifier the Host must import for each expose. */
export function contractModuleSpecifiers(
  contract: RemoteContract = REMOTE_CONTRACT
): string[] {
  const specifiers: string[] = []
  for (const [remote, exposes] of Object.entries(contract)) {
    for (const module of Object.values(exposes ?? {})) {
      specifiers.push(`${remote}/${module}`)
    }
  }
  return specifiers.sort()
}

export interface RouteSpecifierDiff {
  missing: string[]
  unexpected: string[]
}

/** Set difference between the contract and the Host's route table. */
export function compareRouteSpecifiers(
  source: string,
  contract: RemoteContract = REMOTE_CONTRACT,
  remoteNames: readonly string[] = REMOTE_NAMES
): RouteSpecifierDiff {
  const expected = new Set(contractModuleSpecifiers(contract))
  const actual = new Set(remoteImportSpecifiers(source, remoteNames))

  return {
    missing: [...expected].filter((specifier) => !actual.has(specifier)).sort(),
    unexpected: [...actual]
      .filter((specifier) => !expected.has(specifier))
      .sort(),
  }
}

/**
 * Throws unless the Host's literal Remote imports are exactly one specifier per
 * `REMOTE_CONTRACT` entry: a renamed, removed, or extra module fails.
 */
export function assertRouteSpecifiers(
  source: string,
  contract: RemoteContract = REMOTE_CONTRACT,
  remoteNames: readonly string[] = REMOTE_NAMES
): void {
  const { missing, unexpected } = compareRouteSpecifiers(
    source,
    contract,
    remoteNames
  )
  if (missing.length === 0 && unexpected.length === 0) return

  const problems: string[] = []
  if (missing.length > 0) {
    problems.push(`missing Host import(s) for ${missing.join(", ")}`)
  }
  if (unexpected.length > 0) {
    problems.push(`unexpected Host import(s): ${unexpected.join(", ")}`)
  }

  throw new Error(
    `Host route specifiers do not match the Federation contract: ${problems.join("; ")}`
  )
}

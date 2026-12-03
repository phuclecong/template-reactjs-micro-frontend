/**
 * @workspace/remote-contract
 *
 * The compile-time and CI-time source of truth for Module Federation in this
 * repo. It declares:
 *
 * - every Remote container name (`REMOTE_NAMES`);
 * - the Exposed modules each Remote publishes (`REMOTE_CONTRACT`);
 * - the props each Exposed page accepts;
 * - the shared-dependency definition every Vite config consumes.
 *
 * It has no React/Refine runtime dependency: React types are only used by the
 * ambient declarations in `./ambient`.
 */

export const REMOTE_NAMES = ["tasks", "admin"] as const

export type RemoteName = (typeof REMOTE_NAMES)[number]

/** Host-owned live-status value passed to the Dashboard Remote page. */
export type LiveStatus = "offline" | "connecting" | "live" | "reconnecting"

export type DashboardPageProps = { liveStatus: LiveStatus }
export type TasksPageProps = Record<string, never>
export type UsersPageProps = Record<string, never>
export type RolesPageProps = Record<string, never>

/**
 * Expose key per Remote -> the module name the Host imports. The key is the
 * federation expose key (`"./TasksPage"`); the value is the suffix in the
 * virtual module specifier (`tasks/TasksPage`).
 */
export const REMOTE_CONTRACT = {
  tasks: {
    "./DashboardPage": "DashboardPage",
    "./TasksPage": "TasksPage",
  },
  admin: {
    "./UsersPage": "UsersPage",
    "./RolesPage": "RolesPage",
  },
} as const

export type ExposedModuleName<R extends RemoteName> =
  keyof (typeof REMOTE_CONTRACT)[R]

export type ExposeFile = { import: string }

/**
 * Types a Remote's `exposes` mapping against the contract. A literal that
 * omits, adds, or renames an Exposed module fails typecheck.
 */
export function defineExposes<R extends RemoteName>(
  remote: R,
  files: Record<ExposedModuleName<R>, ExposeFile>
): Record<ExposedModuleName<R>, ExposeFile> {
  // The runtime value is the mapping itself; `remote` exists only to tie the
  // key set to the contract at compile time.
  void remote
  return files
}

export interface SharedDependency {
  singleton: boolean
  requiredVersion: string
  strictVersion: boolean
}

/**
 * Shared-dependency definition consumed by every Vite config. Only
 * context-bearing library roots are shared; the `@module-federation/vite`
 * plugin materializes React subpaths (`react/jsx-runtime`, `react-dom/client`)
 * from the roots. Do not add `react/`, `react-dom/`, or `scheduler`, and do
 * not share workspace leaf libraries (they bundle per app).
 */
export const SHARED_DEPENDENCIES = {
  react: {
    singleton: true,
    requiredVersion: "^19.2.6",
    strictVersion: false,
  },
  "react-dom": {
    singleton: true,
    requiredVersion: "^19.2.6",
    strictVersion: false,
  },
  "react-router": {
    singleton: true,
    requiredVersion: "^7.0.2",
    strictVersion: false,
  },
  "react-router-dom": {
    singleton: true,
    requiredVersion: "^7.0.2",
    strictVersion: false,
  },
  "@refinedev/core": {
    singleton: true,
    requiredVersion: "^5.0.12",
    strictVersion: false,
  },
  "@refinedev/react-router": {
    singleton: true,
    requiredVersion: "^2.0.4",
    strictVersion: false,
  },
  "@tanstack/react-query": {
    singleton: true,
    requiredVersion: "^5.105.3",
    strictVersion: false,
  },
  i18next: {
    singleton: true,
    requiredVersion: "^26.7.1",
    strictVersion: false,
  },
  "react-i18next": {
    singleton: true,
    requiredVersion: "^17.1.12",
    strictVersion: false,
  },
} as const satisfies Record<string, SharedDependency>

export interface RemoteFederationOptions {
  name: RemoteName
  filename: "remoteEntry.js"
  exposes: Record<string, ExposeFile>
  shared: typeof SHARED_DEPENDENCIES
  manifest: true
  dts: false
  dev: { remoteHmr: true }
}

/**
 * The Federation options shared by every Remote producer. Keeping them here
 * stops the two Remote Vite configs from drifting on the share block, stable
 * entry filename, manifest flag, or HMR setting. The Host builds its own
 * options because it also declares `remotes` and `shareStrategy`.
 */
export function remoteFederationOptions(
  name: RemoteName,
  exposes: Record<string, ExposeFile>
): RemoteFederationOptions {
  return {
    name,
    filename: "remoteEntry.js",
    exposes,
    shared: SHARED_DEPENDENCIES,
    manifest: true,
    dts: false,
    dev: { remoteHmr: true },
  }
}

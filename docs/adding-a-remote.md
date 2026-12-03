# Adding a third Remote

This recipe adds another independently deployed **Remote** to the Host. The two
existing Remotes (`tasks` and `admin`) are the template: copy their config
shape, then change the names, Exposed modules, ports, and feature source.

Read these first:

- [Federation contract](../packages/remote-contract/src/index.ts) — Remote
  names, Exposed modules, prop shapes, and Shared dependencies.
- [ADR-0028 — Route-level microfrontends via Module Federation](adr/0028-route-level-microfrontends-module-federation.md)
- [ADR-0029 — Remotes deploy independently at stable URLs](adr/0029-independent-remote-deployment.md)
- [Deployment guide](deployment.md)

Throughout, replace `<name>` with the new Remote's package name (for example
`reports`) and `<Page>` with each Exposed module (for example `ReportsPage`).

## 1. Declare the Remote in the Federation contract

Edit [`packages/remote-contract/src/index.ts`](../packages/remote-contract/src/index.ts):

1. Add the name to `REMOTE_NAMES`:

   ```ts
   export const REMOTE_NAMES = ["tasks", "admin", "<name>"] as const
   ```

2. Add a props type for each Exposed page. Use `Record<string, never>` when the
   page takes no props:

   ```ts
   export type ReportsPageProps = Record<string, never>
   ```

3. Add the Exposed modules to `REMOTE_CONTRACT`:

   ```ts
   export const REMOTE_CONTRACT = {
     // …
     "<name>": {
       "./ReportsPage": "ReportsPage",
     },
   } as const
   ```

4. Declare the ambient modules in
   [`packages/remote-contract/src/ambient.d.ts`](../packages/remote-contract/src/ambient.d.ts)
   so the Host can type a literal import:

   ```ts
   declare module "<name>/ReportsPage" {
     const ReportsPage: import("react").ComponentType<
       import("@workspace/remote-contract").ReportsPageProps
     >
     export default ReportsPage
   }
   ```

The contract's `defineExposes()` is typed against `REMOTE_CONTRACT`, so the
Remote's Vite config will not typecheck until its exposes match these keys. The
manifest test iterates `REMOTE_NAMES`, so it also picks up the new Remote
automatically (step 9).

## 2. Scaffold the app

Create `apps/<name>/` by copying the config shape of
[`apps/tasks`](../apps/tasks) or [`apps/admin`](../apps/admin):

| File                                                       | What to do                                                                                                                                                                                                                                         |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                                             | `"name": "<name>"`; scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `lint`, `format`, `typecheck`, `test`, `perf` (`pnpm run build && node ../host/scripts/perf/remote-budget.mjs`). Add `@workspace/remote-contract` as a dependency. |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | Copy from an existing Remote; keep the `@/*` alias and workspace path mappings, including `@workspace/remote-contract`.                                                                                                                            |
| `eslint.config.js`                                         | Copy from an existing Remote.                                                                                                                                                                                                                      |
| `vitest.config.ts`                                         | Copy the Remote config (alias, dedupe, `jsdom`, setup file).                                                                                                                                                                                       |
| `index.html`                                               | Update `<title>`; keep the `/src/main.tsx` entry.                                                                                                                                                                                                  |
| `src/main.tsx`                                             | The standalone placeholder page; a Remote is a hot-reload target, not a standalone data app.                                                                                                                                                       |
| `perf-budgets.json`                                        | Add one entry per Exposed module; `pnpm --filter <name> perf` enforces it.                                                                                                                                                                         |

`vitest.config.ts` and `eslint.config.js` stay per-app tooling config: they
are small, resolve the app's own aliases/stubs, and are intentionally not
shared from a package. Keep them minimal and copied from an existing Remote.

Choose the next free port pair. The existing assignments are 5174/4174
(`tasks`) and 5175/4175 (`admin`), so a third Remote commonly uses **5176**
(dev) and **4176** (preview). The port must match the Vite config and every
reference below.

## 3. Configure Module Federation

Create `apps/<name>/vite.config.ts` following an existing Remote. The
load-bearing pieces:

```ts
import { federation } from "@module-federation/vite"
import {
  defineExposes,
  remoteFederationOptions,
} from "@workspace/remote-contract"

export default defineConfig({
  plugins: [
    federation(
      remoteFederationOptions(
        "<name>",
        // Typed against REMOTE_CONTRACT: a missing or renamed expose fails typecheck.
        defineExposes("<name>", {
          "./ReportsPage": { import: "./src/exposed/reports-page.tsx" },
        })
      )
    ),
    react(),
    tailwindcss(),
  ],
  // `@/` alias, dedupe: ["react", "react-dom", "react-i18next"] …
  server: {
    port: 5176,
    strictPort: true,
    origin: "http://localhost:5176",
    cors: true,
  },
  preview: {
    port: 4176,
    strictPort: true,
    cors: { origin: ["http://localhost:4173"], methods: ["GET", "HEAD"] },
  },
})
```

Rules:

- `federation()` runs first so it sees the original module graph.
- Use `defineExposes()` and `remoteFederationOptions()`; the latter supplies
  `SHARED_DEPENDENCIES`, the stable entry filename, the manifest flag, and HMR.
  Do not duplicate the shared list or the expose names.
- Never make the new Remote a host of other Remotes.
- `dev.remoteHmr: true` enables cross-federation HMR from the Host. If it
  misbehaves, set `remoteHmr: "full-reload"` (see the
  [development workflow](../README.md#development-workflow)).
- Preview CORS allows only the composed Host origin `http://localhost:4173`,
  matching the deployment allowlist.

## 4. Register the Host's route and federation entry

1. **Declare the remote in the Host's federation config**
   (`apps/host/vite.config.ts`): add an entry to `remotes` alongside `tasks` and
   `admin`:

   ```ts
   "<name>": {
     type: "module",
     name: "<name>",
     entry: reportsRemoteEntry, // VITE_REMOTE_<NAME>_URL or the local default
     entryGlobalName: "<name>",
     shareScope: "default",
   },
   ```

   Add a `DEFAULT_<NAME>_REMOTE_ENTRY` constant (for the default example,
   `http://localhost:5176/remoteEntry.js`) and read
   `VITE_REMOTE_<NAME>_URL` the same way the existing two read theirs.

2. **Add the environment variable** to `globalEnv` in `turbo.json` so changing
   it invalidates cached builds.

3. **Add the route loader** to
   [`apps/host/src/routes/route-loaders.ts`](../apps/host/src/routes/route-loaders.ts)
   with a literal dynamic import (the federation plugin must analyze it):

   ```ts
   "/reports": () =>
     import("<name>/ReportsPage").then((module) => ({
       default: module.default,
     })),
   ```

4. **Add the route** in `apps/host/src/App.tsx` inside the protected
   `AppShellLayout` route, wrapped in `RetryableLazy` like the existing Remote
   routes:

   ```tsx
   <Route
     path="/reports"
     element={<LazyRoute path="/reports" fallback={<TablePageSkeleton />} />}
   />
   ```

   If the expose takes props, create a route component like `DashboardRoute`
   that reads the Host state and passes it to `RetryableLazy`.

5. **Add the sidebar link** in `apps/host/src/components/app-sidebar.tsx` using
   `IntentLink`, so hover/focus/pointer-down prefetches the Remote entry.

Nothing imports the Remote at module evaluation, so no Remote entry is
requested at startup. `prefetchRoute` reaches the same loader, so intent warms
the entry the route will use.

## 5. Create the Exposed page, translations, and CSS

Follow `apps/tasks/src/exposed/tasks-page.tsx`:

```tsx
import type { ComponentType } from "react"
import type { ReportsPageProps } from "@workspace/remote-contract"

import "@/i18n"
import "@/styles/remote.css"

import { ReportsView } from "@/pages/reports"

const ReportsPage: ComponentType<ReportsPageProps> = () => <ReportsView />

export default ReportsPage
```

- The expose imports `@/i18n` and `@/styles/remote.css`; both must be in the
  expose graph so translation slices and styles are applied before first paint.
- Add `src/i18n/en.ts` and `src/i18n/vi.ts` with only the new feature's slices,
  and register both in `src/i18n.ts` with
  `registerTranslationSlice(i18n, { en, vi })` from
  `@workspace/shared-lib/i18n/register-translation-slice`. That helper owns the
  `initialized` guard and the deep/overwrite merge. Never call `i18n.init` in a
  Remote.
- Create `src/styles/remote.css` exactly like the existing Remotes: import
  `@workspace/ui/theme.css`, `tailwindcss/theme.css` in `layer(theme)`, and
  `tailwindcss/utilities.css` in `layer(remote-utilities)`. Add `@source` globs
  for this Remote's own sources and the shared packages it renders
  (`packages/ui/src`, `packages/shared-lib/src`, `packages/date-utils/src`,
  `packages/api/src`), mirroring the Host's `@source not` exclusions for
  tests/specs/stories and Storybook-only primitives. Do not add preflight or
  token values; the Host owns those.
- Add page-shaped skeletons to `src/components/page-skeletons.tsx` using the
  Remote's own column widths and translation keys, built from
  `@workspace/shared-lib/components/skeleton-parts` (`Bar`,
  `LoadingAnnouncement`). The Host keeps only its generic
  `TablePageSkeleton`.

## 6. Move the feature source and tests

If the feature currently lives in the Host, move the whole vertical slice:

- `apps/host/src/pages/<feature>/` → `apps/<name>/src/pages/<feature>/`
- its tests → `apps/<name>/test/`
- its translation slice → `apps/<name>/src/i18n/{en,vi}.ts`
- its page skeleton → `apps/<name>/src/components/page-skeletons.tsx`

Update imports and delete the Host copies. A feature that fetches through
Refine hooks keeps working because the Shared dependencies resolve to the Host's
singletons; the Remote must not introduce its own provider, QueryClient, or
router. Shared helpers that move belong in the package that owns them
(`@workspace/shared-lib`, `@workspace/ui`), not in a Remote.

## 7. Wire tests

1. **Host Vitest stubs.** In `apps/host/vitest.config.ts`, alias each new
   federation specifier (`<name>/ReportsPage`) to a stub under
   `apps/host/test/stubs/`, as the existing four are. Host unit tests never load
   a real Remote.
2. **Playwright `webServer`.** Add an entry to the `webServer` array in
   [`apps/host/playwright.config.ts`](../apps/host/playwright.config.ts):

   ```ts
   {
     command: "pnpm --filter <name> dev",
     url: "http://localhost:5176",
     reuseExistingServer: !process.env.CI,
     timeout: 120_000,
   },
   ```

   The composed suite (`pnpm --filter host test:e2e`) now starts the Host and
   all three Remotes.

3. **Composed coverage.** Add or extend a spec under `apps/host/e2e/` that
   navigates to the new route and asserts the page renders inside the Host
   shell. If the Remote has its own stylesheet, add it to `REMOTE_CSS_SOURCES`
   in `apps/host/e2e/helpers.ts` so readiness waits for its CSS.

## 8. Update the composed preview and budgets

- **Composed preview.** No edit is needed. `scripts/serve-composed.mjs`
  discovers the apps under `apps/*`: the app whose package name is `host` is
  the Host (SPA fallback, no CORS), and every other app that depends on
  `@module-federation/vite` is a Remote (no fallback, Host CORS). Each app's
  port comes from its Vite `preview.port`, so keep that in sync with the
  port pair chosen above. `verify:real-build` uses the same discovery to find
  every built Remote manifest.

- **Root performance gate.** Add `pnpm --filter <name> perf` to the root `perf`
  script in `package.json`.
- **Local composed check.**

  ```bash
  VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \
  VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \
  VITE_REMOTE_REPORTS_URL=http://localhost:4176/remoteEntry.js \
  pnpm build
  pnpm serve:composed
  ```

## 9. Run the manifest guard

The guard builds on the contract's `REMOTE_NAMES`:

```bash
pnpm build
pnpm --filter @workspace/remote-contract verify:manifests
```

It reads each Remote's `dist/mf-manifest.json` and fails unless the Exposed
modules are exactly the contract's keys. It also scans
`apps/host/src/routes/route-loaders.ts` and fails unless its literal Remote
import specifiers are exactly one `${remote}/${module}` per contract entry, so
a renamed Exposed module cannot leave the Host importing the old name. CI runs
the same command after `pnpm build` (see `.github/workflows/ci.yml`), so a
mismatch fails the pull request rather than a user's browser.

## 10. Add the Vercel project

1. Create a new Vercel project from the same repository: root directory
   `apps/<name>`, build command `pnpm --filter <name> build`, output directory
   `dist`. No SPA rewrite.
2. Add `apps/<name>/vercel.json` copied from an existing Remote: revalidate
   `remoteEntry.js`, `mf-manifest.json`, and `mf-stats.json`; make `/assets/*`
   immutable; pin `Access-Control-Allow-Origin` to the Host production origin on
   all federation files.
3. Assign a stable production URL and set `VITE_REMOTE_<NAME>_URL` in the Host
   project's Production and Preview environments, then redeploy the Host. Set
   `VITE_API_URL` for the new Remote too if it runs against the real backend
   (each app bundles its own copy of the API helper).
4. Follow the publish order and rollback rules in the
   [deployment guide](deployment.md): assets and chunks before the stable entry
   and manifest, promote the alias to cut over, and roll back by moving the
   alias.

## Ownership rules

The split only buys independent deployment if the boundaries hold:

| The Host owns                                                       | The Remote owns                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------------- |
| The route table and URLs                                            | Its feature pages, components, hooks, and utilities             |
| The sidebar and App shell                                           | Its own translation slices (registered into the Host's i18next) |
| Every Refine provider, QueryClient, auth, access control, and theme | Its page skeletons                                              |
| Design-token values and preflight                                   | Utility CSS only, in the `remote-utilities` layer               |
| The live transport and any props passed across the boundary         | Rendering inside the Host's provider and router tree            |

A Remote must not create a provider, router, QueryClient, or shell, must not
call `i18n.init`, and must not ship design-token values or preflight.

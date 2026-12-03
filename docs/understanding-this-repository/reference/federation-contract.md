# Federation contract cheat sheet

Source: [`packages/remote-contract/src/index.ts`](../../../packages/remote-contract/src/index.ts).

## The declared topology

| Remote  | Exposed module    | Host route   | Props                         |
| ------- | ----------------- | ------------ | ----------------------------- |
| `tasks` | `./DashboardPage` | `/dashboard` | `{ liveStatus: LiveStatus }`  |
| `tasks` | `./TasksPage`     | `/tasks`     | none                          |
| `admin` | `./UsersPage`     | `/users`     | none                          |
| `admin` | `./RolesPage`     | `/roles`     | none                          |

Host import specifiers are `tasks/DashboardPage`, `tasks/TasksPage`,
`admin/UsersPage`, `admin/RolesPage`.

## The contract API

```ts
REMOTE_NAMES = ["tasks", "admin"] as const

REMOTE_CONTRACT = {
  tasks: { "./DashboardPage": "DashboardPage", "./TasksPage": "TasksPage" },
  admin: { "./UsersPage": "UsersPage", "./RolesPage": "RolesPage" },
} as const

defineExposes(remote, files)          // types a Remote's exposes
remoteFederationOptions(remote, files)// stable entry, shared deps, manifest, HMR
SHARED_DEPENDENCIES                   // singleton runtime libraries
```

## Shared dependencies

Must resolve to one instance across the Host and every Remote:

```text
react, react-dom,
react-router, react-router-dom,
@refinedev/core, @refinedev/react-router,
@tanstack/react-query,
i18next, react-i18next
```

Each is `singleton: true`, `strictVersion: false`.

Not shared:

- React subpaths (`react/jsx-runtime`, `react-dom/client`) — materialized by the
  plugin from the roots.
- Workspace leaf libraries (`@workspace/ui`, `@workspace/shared-lib`,
  `@workspace/date-utils`, `@workspace/api`, `@workspace/observability`) — they
  bundle per app.

## The guards

| Guard                  | When            | What it catches                                      | Command |
| ---------------------- | --------------- | ---------------------------------------------------- | ------- |
| `defineExposes` typing | typecheck       | Remote exposes missing/extra/renamed                  | `pnpm typecheck` |
| Ambient declarations   | typecheck       | Host imports or props wrong                           | `pnpm typecheck` |
| Manifest check         | after build     | Built `mf-manifest.json` exposes differ from contract | `pnpm --filter @workspace/remote-contract verify:manifests` |
| Route specifier check  | after build     | Host's literal imports differ from contract           | same command |
| Real-build verification| after build     | Sharing contract, MSW leakage, chunk limits           | `pnpm --filter host verify:real-build` |
| Startup assertion      | after build     | A Remote entry fetched at startup                     | `pnpm --filter host perf:startup` |

CI runs lint → typecheck → test → build → manifest guard → real-build check →
Storybook → perf, then e2e.

## Changing an Exposed module

1. `REMOTE_CONTRACT` (and prop type if its shape changes).
2. `ambient.d.ts`.
3. The Remote's `defineExposes`.
4. The Host's `route-loaders.ts` literal import.
5. The Host's route in `App.tsx` if path/props change.
6. `pnpm typecheck`.
7. `pnpm build` + `verify:manifests`.

If you only change the page implementation, none of this applies.

## Failure modes

| Symptom                                   | Meaning / action                                        |
| ----------------------------------------- | ------------------------------------------------------- |
| Type error in `defineExposes`             | Remote exposes drifted from the contract                |
| Type error in a Host import               | Missing/renamed ambient declaration                     |
| `verify:manifests` says missing/unexpected| Built artifact disagrees with the contract              |
| Route specifier guard fails               | Host still imports an old module name                   |
| Remote page shows a retry surface         | Entry/expose could not load; check URL, CORS, deploy    |
| `federation.version_mismatch` event       | Two versions of a shared singleton registered; non-fatal |
| No Remote request at startup              | Expected; `loaded-first` + literal dynamic imports      |

## Where the rules are written

- [ADR-0028](../../adr/0028-route-level-microfrontends-module-federation.md) —
  topology and shared-singleton contract.
- [ADR-0029](../../adr/0029-independent-remote-deployment.md) — stable URLs,
  version behaviour, rollback.
- [`docs/microfrontend-spike.md`](../../microfrontend-spike.md) — evidence that
  the contract works.
- [Lesson 0005](../0005-contract-and-guards.md) — guided explanation.

## Links

- [Course index](../README.md)
- [Request lifecycle](./request-lifecycle.md)

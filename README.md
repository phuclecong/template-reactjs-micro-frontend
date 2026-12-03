# React micro frontend template

[Understanding this repository](./docs/understanding-this-repository/README.md)

A runnable reference app composed at runtime from a **Host** and two
independently deployed **Remotes**. It is built on Refine + React Router 7 +
React 19 + Vite + TypeScript + Tailwind/shadcn. The backend is mocked from a
contract-first OpenAPI 3.0 spec via MSW, so the front end is fully functional
today and the spec hands off to FastAPI later. The template demonstrates Module
Federation composition, role-based access control with additive Role sets (an
Administrator is a User holding the `admin` System Role), Google sign-in and
password reset, i18n (en/vi with currency formatting), tables with debounced
search, WCAG 2.2 AA accessibility, and a full test harness (Vitest, Playwright,
and Storybook).

See [`GLOSSARY.md`](./GLOSSARY.md) for the vocabulary used below (Host, Remote,
Exposed module, Shared dependency, Federation contract).

## Topology and ownership

| App     | Package | Role   | Dev port | Preview port |
| ------- | ------- | ------ | -------- | ------------ |
| `host`  | `host`  | Host   | 5173     | 4173         |
| `tasks` | `tasks` | Remote | 5174     | 4174         |
| `admin` | `admin` | Remote | 5175     | 4175         |

The **Host** is the only application the user opens. It owns the App shell,
routing, identity, and every cross-cutting provider, and it composes the
Remotes into its routes. A **Remote** owns one feature domain and publishes
**Exposed modules** for the Host to render; it does not own the shell, the
route table, or any provider.

| Concern                                                                                                                                                      | Owner        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| App shell, sidebar, route table, auth pages + guards, Refine providers, Profile, Settings, live SSE transport + live status store, design tokens + preflight | `apps/host`  |
| Dashboard and Tasks pages, their components/hooks/utils/tests, Dashboard and Tasks translation slices, their page skeletons                                  | `apps/tasks` |
| Users and Roles pages, their components/hooks/utils/tests, Users and Roles translation slices, their page skeletons                                          | `apps/admin` |

Remotes render inside the Host's React, Refine, Router, QueryClient, and i18n
providers. Only the Host initializes i18next or creates a provider; only the
Host owns the URL route table.

### Exposed modules

| Remote  | Exposed module    | Expose file                                 | Host route   |
| ------- | ----------------- | ------------------------------------------- | ------------ |
| `tasks` | `./DashboardPage` | `apps/tasks/src/exposed/dashboard-page.tsx` | `/dashboard` |
| `tasks` | `./TasksPage`     | `apps/tasks/src/exposed/tasks-page.tsx`     | `/tasks`     |
| `admin` | `./UsersPage`     | `apps/admin/src/exposed/users-page.tsx`     | `/users`     |
| `admin` | `./RolesPage`     | `apps/admin/src/exposed/roles-page.tsx`     | `/roles`     |

The [Federation contract](./packages/remote-contract/src/index.ts) is the
compile-time source of truth for these names, the Exposed modules, the prop
shapes, and the **Shared dependencies** that must resolve to one runtime
instance across the Host and every Remote. Each Remote's Vite config consumes
`defineExposes()` (through the shared `remoteFederationOptions()`), and every
app consumes the shared-dependency definition (`SHARED_DEPENDENCIES`) from
[`@workspace/remote-contract`](./packages/remote-contract/), so a missing or
renamed Exposed module is a type error, and CI rejects a built manifest or a
Host route table that does not match the contract.

The architecture decisions are recorded in
[ADR-0028 (route-level microfrontends via Module Federation)](./docs/adr/0028-route-level-microfrontends-module-federation.md)
and [ADR-0029 (independent Remote deployment)](./docs/adr/0029-independent-remote-deployment.md).

## Project structure

```bash
├── apps/
│   ├── host/                  # Host: shell, routing, auth, providers, Profile, Settings
│   ├── tasks/                 # tasks Remote: Dashboard + Tasks Exposed modules
│   └── admin/                 # admin Remote: Users + Roles Exposed modules
├── packages/
│   ├── remote-contract/       # @workspace/remote-contract: Federation contract + manifest check
│   ├── observability/         # @workspace/observability: logger, session, events, web vitals
│   ├── shared-lib/            # Shared app infra: table shell, bulk actions, lazy/retry, intent prefetch
│   ├── ui/                    # Shared shadcn/ui components + theme contract + Storybook
│   ├── api/                   # OpenAPI 3.0 contract + MSW-backed mock API
│   ├── date-utils/            # Shared local-day ↔ UTC-instant date helpers
│   ├── eslint-config/         # Shared ESLint configs
│   └── typescript-config/     # Shared tsconfig presets
├── docs/
│   ├── adr/                   # Architecture decision records (see 0028 and 0029)
│   ├── adding-a-remote.md     # Step-by-step recipe for a third Remote
│   ├── deployment.md          # Vercel deployment, caching/CORS, rollback
│   ├── microfrontend-spike.md # Spike acceptance criteria, kill-switch, evidence
│   └── agents/                # Agent-facing workflow docs
├── scripts/
│   └── serve-composed.mjs     # Serve the three production builds together
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

## Up and running

1. Install dependencies and start all three apps:

```bash
pnpm i
pnpm dev
```

2. Open the Host at http://localhost:5173/

`pnpm dev` runs `turbo dev`, which starts the Host (5173) and both Remotes
(5174, 5175) together. The Remote dev servers exist so the Host can load their
federation entries with hot reload; opening a Remote origin directly shows a
placeholder page, not the application.

3. Log in with a demo account

| Email                | Password     | Role(s)             |
| -------------------- | ------------ | ------------------- |
| `admin@example.com`  | `adminpass`  | `admin`             |
| `member@example.com` | `memberpass` | `member`            |
| `bob@example.com`    | `bobpass`    | `member`, `manager` |

## Commands

| Command                | Description                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm install`         | Install dependencies for all workspaces.                                                    |
| `pnpm dev`             | Start the Host and both Remotes (ports 5173, 5174, 5175).                                   |
| `pnpm build`           | Build all three apps for production.                                                        |
| `pnpm lint`            | Run ESLint across the monorepo.                                                             |
| `pnpm typecheck`       | Run `tsc` across the monorepo.                                                              |
| `pnpm test`            | Run the composed-preview server tests, then Vitest across the workspaces.                   |
| `pnpm test:scripts`    | Run only the `scripts/serve-composed.mjs` tests.                                            |
| `pnpm test:e2e`        | Run the Playwright suite against the composed Host + both Remotes.                          |
| `pnpm test:e2eui`      | Run the Playwright suite in UI mode.                                                        |
| `pnpm perf`            | Run the Host, tasks, and admin bundle budgets plus the Host startup assertion.              |
| `pnpm serve:composed`  | Serve the three production builds on 4173/4174/4175 with deployment caching and CORS rules. |
| `pnpm format`          | Format the monorepo with Prettier.                                                          |
| `pnpm storybook`       | Start Storybook for `packages/ui`.                                                          |
| `pnpm build-storybook` | Build the static Storybook.                                                                 |
| `pnpm view-openapi`    | View the OpenAPI 3.0 contract.                                                              |

Each app is also a workspace, so a command can be scoped with `--filter`:

| App                     | Scripts                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter host …`  | `dev`, `build`, `preview`, `lint`, `format`, `typecheck`, `test`, `test:e2e`, `perf`, `perf:startup`, `verify:real-build` |
| `pnpm --filter tasks …` | `dev`, `build`, `preview`, `lint`, `format`, `typecheck`, `test`, `perf`                                                  |
| `pnpm --filter admin …` | `dev`, `build`, `preview`, `lint`, `format`, `typecheck`, `test`, `perf`                                                  |

## Development workflow

**Lazy Remotes.** The Host imports each page through a literal dynamic import
in [`apps/host/src/routes/route-loaders.ts`](./apps/host/src/routes/route-loaders.ts)
(for example `import("tasks/TasksPage")`). The federation config uses
`shareStrategy: "loaded-first"`, so **no Remote entry is fetched at startup or
while idle**. A Remote's entry, manifest, and chunks are requested only when its
route renders (or when intent prefetch warms it).

**Intent prefetch.** `routeLoaders` is shared by the route and by
`prefetchRoute`. The sidebar and other navigation use `IntentLink`, which warms
the exact route module on hover, keyboard focus, or pointer down — never on
render. The first navigation to a Remote therefore usually finds its entry
already loaded without paying for it at startup.

**Cross-federation HMR.** Both sides set `dev: { remoteHmr: true }` in their
`federation()` config, so editing a Remote's source hot-updates it inside the
running Host. If Remote HMR misbehaves, set
`dev: { remoteHmr: "full-reload" }` in the affected app's Vite config: the page
reloads when the Remote changes instead of patching it live. `pnpm dev` already
runs each Remote's Vite dev server alongside the Host; when troubleshooting,
run the Remote server directly (`pnpm --filter tasks dev` or
`pnpm --filter admin dev`) and confirm the Host's `VITE_REMOTE_*_URL` points at
it. There is no `vite build --watch` fallback.

## Federation contract and ADRs

- Contract package: [`packages/remote-contract/`](./packages/remote-contract/)
  (`REMOTE_NAMES`, `REMOTE_CONTRACT`, `defineExposes`,
  `remoteFederationOptions`, `SHARED_DEPENDENCIES`, and the manifest and
  route-specifier checks).
- [ADR-0028 — Route-level microfrontends via Module Federation](./docs/adr/0028-route-level-microfrontends-module-federation.md)
- [ADR-0029 — Remotes deploy independently at stable URLs](./docs/adr/0029-independent-remote-deployment.md)
- [Microfrontend spike and kill-switch](./docs/microfrontend-spike.md)
- [Adding a third Remote](./docs/adding-a-remote.md)

## The applications

- [`apps/host`](./apps/host/README.md) — the Host: App shell, routing, auth,
  providers, Profile, Settings, live transport, design tokens, and composition.
- [`apps/tasks`](./apps/tasks/README.md) — the tasks Remote: `./DashboardPage`
  and `./TasksPage`.
- [`apps/admin`](./apps/admin/README.md) — the admin Remote: `./UsersPage` and
  `./RolesPage`.

## Design system and shared packages

[`packages/ui`](./packages/ui/README.md) holds domain-agnostic primitives
(Button, Dialog, Field, Sidebar, Table, …) built on Base UI + Tailwind, with
Storybook, plus the theme contract (`@workspace/ui/theme.css`) every Remote
imports. [`packages/shared-lib`](./packages/shared-lib/README.md) holds the
React Router-coupled table shell, the bulk-action lifecycle, and the
lazy/retry/prefetch helpers. [`packages/observability`](./packages/observability/)
holds the logger, Analytics session, Business events, error reporting, and web
vitals.

## Mock API

[`packages/api`](./packages/api/README.md) is the contract-first mock API layer:
`openapi.yaml` is the source of truth, compiled to MSW handlers and generated
TypeScript types.

## Deployment

The Host and each Remote are separate Vercel projects at stable URLs. See
[`docs/deployment.md`](./docs/deployment.md) for projects, environment
variables, caching/CORS, publish order, and rollback. To add another Remote,
follow [`docs/adding-a-remote.md`](./docs/adding-a-remote.md).

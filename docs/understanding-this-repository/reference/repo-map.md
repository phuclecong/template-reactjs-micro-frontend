# Repository map

A quick reference for "where does this live?" and "where do I look?".

## Top level

```text
.
├── apps/
│   ├── host/                Host application (5173 / 4173)
│   ├── tasks/               tasks Remote (5174 / 4174)
│   └── admin/               admin Remote (5175 / 4175)
├── packages/
│   ├── remote-contract/     names, exposes, prop shapes, shared dependencies
│   ├── shared-lib/          tables, bulk actions, lazy/retry, prefetch, helpers
│   ├── ui/                  shadcn/Base UI primitives, theme contract, Storybook
│   ├── api/                 OpenAPI contract + MSW mock API
│   ├── observability/       logger, session, business events, web vitals
│   ├── date-utils/          local-day ↔ UTC-instant helpers
│   ├── eslint-config/       shared ESLint configs
│   └── typescript-config/   shared tsconfig presets
├── docs/
│   ├── adr/                 architecture decision records (0001–0029)
│   ├── agents/              agent-facing workflow docs
│   ├── note/                this onboarding course
│   ├── adding-a-remote.md   recipe for a new Remote
│   ├── deployment.md        Vercel, env, caching/CORS, rollback
│   └── microfrontend-spike.md  acceptance criteria and evidence
├── scripts/
│   └── serve-composed.mjs   serves the three production builds together
├── .github/workflows/ci.yml CI pipeline
├── GLOSSARY.md              canonical domain vocabulary
├── README.md                front door and ownership tables
├── package.json             root scripts (turbo)
├── pnpm-workspace.yaml      apps/* and packages/*
└── turbo.json               task graph and globalEnv
```

## Per-app layout

### `apps/host`

```text
src/
├── main.tsx                 root render + error boundary + observability
├── App.tsx                  BrowserRouter + route table
├── components/              app shell, sidebar, IntentLink, skeletons, theme
├── pages/                   auth/, profile/, settings/ (Host-owned slices)
├── providers/               data, live, auth, access-control, i18n,
│                            notification, audit-log, Providers wrapper
├── routes/                  route components, guards, layout, route-loaders
├── styles/app.css           Host Tailwind entry (tokens + preflight)
├── types/remotes.d.ts       imports the Federation ambient types
└── utils/                   auth-client, i18n, mock-worker, http-client, ...
test/                        Vitest unit tests + Remote stubs
e2e/                         Playwright composed suite
```

### `apps/tasks`

```text
src/
├── exposed/                 dashboard-page.tsx, tasks-page.tsx
├── pages/dashboard/         Dashboard feature (charts, summary hook)
├── pages/tasks/             Tasks feature (table, filters, bulk, import/export)
├── components/              Remote page skeletons
├── i18n.ts + i18n/          translation slice registration + en/vi
├── styles/remote.css        Remote utility CSS
└── main.tsx                 standalone placeholder (not the app)
test/                        Vitest suites for features and exposes
```

### `apps/admin`

Same shape as `tasks`, with `pages/users/` and `pages/roles/`.

## Where do I look for…?

| Question                                         | Look at                                                        |
| ------------------------------------------------ | -------------------------------------------------------------- |
| Why are there three apps?                        | `README.md`, ADR-0028                                          |
| What is exposed to the Host?                     | `packages/remote-contract/src/index.ts`                        |
| Why does the Host import `tasks/TasksPage`?       | `apps/host/src/routes/route-loaders.ts`                        |
| Which provider owns X?                           | `apps/host/src/providers/`                                     |
| How does a table fetch and paginate?             | `packages/shared-lib/src/hooks/use-table-shell.ts`             |
| How is a table URL encoded?                      | `packages/shared-lib/src/hooks/url-table-state.ts`             |
| How do bulk actions notify/track/invalidate?     | `packages/shared-lib/src/hooks/use-bulk-actions.ts`            |
| How does login work?                             | `apps/host/src/providers/auth-provider.ts`                     |
| Where are permissions decided?                   | `apps/host/src/providers/access-control-provider.ts`, `packages/api/src/policy.ts` |
| Where is the API contract?                       | `packages/api/openapi.yaml`                                    |
| How does the mock backend store data?            | `packages/api/src/collections.ts`, `data-handlers.ts`          |
| How does the Dashboard get live updates?         | `apps/host/src/providers/live-provider.ts`, ADR-0027           |
| How do Remotes get translations?                 | each Remote's `src/i18n.ts` + `registerTranslationSlice`       |
| Why is there no preflight in a Remote?           | `packages/ui/src/styles/globals.css`, ADR-0009/0028            |
| How do I add a Remote?                           | `docs/adding-a-remote.md`                                      |
| How is this deployed?                            | `docs/deployment.md`, ADR-0029                                 |
| What does CI check?                              | `.github/workflows/ci.yml`                                     |

## Dependency rules

```text
apps/host ─┐
apps/tasks ├──▶ packages/*          allowed
apps/admin ┘

packages/*  ✗──▶ apps/*             never
apps/host   ✗──▶ Remote source      never
Remote A    ✗──▶ Remote B source    never
```

The Host reaches a Remote only through a literal federated specifier such as
`"tasks/TasksPage"` or `"admin/UsersPage"`.

## Ownership rule of thumb

- Affects every page, identity, navigation, or theme → **Host**.
- Owns one feature domain → **its Remote**.
- Used by more than one app and has no app-specific behavior → **`packages/*`**.

## Links

- [Course index](../README.md)
- [Ownership lesson](../0003-host-remote-ownership.md)
- [Root README](../../../README.md)

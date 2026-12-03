# 0001 — Orientation: run the app and map the repo

**Outcome:** you can start all three applications, sign in, and explain what
each origin and top-level directory is for.
**Time:** ~10 minutes.

## What this repository is

It is a reusable starter for an authenticated dashboard. The interesting part
is not the domain (Tasks, Users, Roles are examples) — it is the structure:

> One **Host** application owns the shell, routing, auth, and shared context.
> Two **Remotes** own feature slices and are composed into the Host at runtime.

The Host is the only application a user opens. The Remotes are independently
built and deployed front ends that publish **Exposed modules** for the Host to
render. The vocabulary is defined in the root [`GLOSSARY.md`](../../GLOSSARY.md);
use it rather than inventing synonyms.

## The three origins

| App     | Package | Role   | Dev port | Preview port | What lives there                                        |
| ------- | ------- | ------ | -------- | ------------ | ------------------------------------------------------- |
| `host`  | `host`  | Host   | 5173     | 4173         | Shell, routes, auth pages, providers, Profile, Settings |
| `tasks` | `tasks` | Remote | 5174     | 4174         | Dashboard and Tasks features                            |
| `admin` | `admin` | Remote | 5175     | 4175         | Users and Roles features                                |

Opening `http://localhost:5174` or `:5175` directly shows a placeholder page.
That is expected: a Remote depends on the Host's router, Refine, QueryClient,
and i18n providers, so it is a hot-reload target, not a standalone app.

## Run it

```bash
pnpm i
pnpm dev
```

`pnpm dev` runs `turbo dev`, which starts all three Vite servers. Open
<http://localhost:5173> and sign in with one of the demo accounts:

| Email                | Password     | Roles            |
| -------------------- | ------------ | ---------------- |
| `admin@example.com`  | `adminpass`  | Administrator    |
| `member@example.com` | `memberpass` | Member           |
| `bob@example.com`    | `bobpass`    | Member + Manager |

The backend is mocked in the browser. No server or database is needed; see
[lesson 0006](./0006-openapi-first-data-layer.md) for how that works.

## The map

```text
apps/
  host/        Host: shell, routes, auth, providers, Profile, Settings
  tasks/       tasks Remote: Dashboard + Tasks Exposed modules
  admin/       admin Remote: Users + Roles Exposed modules
packages/
  remote-contract/  names, exposes, prop shapes, shared dependencies
  shared-lib/       table shell, bulk actions, lazy/retry, prefetch, helpers
  ui/               shadcn/Base UI primitives, theme contract, Storybook
  api/              OpenAPI contract + MSW-backed mock API
  observability/    logger, session, business events, web vitals
  date-utils/       local-day ↔ UTC-instant helpers
  eslint-config/    shared lint configs
  typescript-config/shared tsconfig presets
docs/
  adr/              architecture decision records (start with 0028, 0029)
  note/             this course
scripts/
  serve-composed.mjs serves the three production builds together
```

## The mental model to keep

```text
Browser
  └── Host (5173)  ── owns shell, URL table, providers, tokens
        ├── renders tasks/DashboardPage ── loaded from 5174 at runtime
        ├── renders tasks/TasksPage     ── loaded from 5174 at runtime
        ├── renders admin/UsersPage     ── loaded from 5175 at runtime
        └── renders admin/RolesPage     ── loaded from 5175 at runtime
```

Three consequences you will see repeatedly:

1. **The Host owns the frame.** There is one router, one QueryClient, one
   i18next instance, one theme.
2. **Remotes own features.** They publish pages; they do not publish routes or
   providers.
3. **Shared code lives in `packages/`.** If two apps need it, it belongs there,
   not in one app imported by the other.

## What to notice when the app is running

- The sidebar, header, profile menu, and theme survive navigation between a
  Host page and a Remote page. That is the shared provider tree.
- The network tab shows no request to `:5174` or `:5175` until you first
  navigate to a Remote route (or hover its sidebar link). That is intentional
  lazy loading.
- The dashboard updates when tasks change. The live transport is Host-owned and
  passed into the Remote as a prop; see
  [lesson 0004](./0004-module-federation-in-this-repo.md).

## Primary source

- [`README.md`](../../README.md) — topology, ownership, commands, and the
  development workflow.
- Official: [Vite guide](https://vite.dev/guide/) for how the dev servers and
  builds work.

## Next

[0002 — Trace one page request](./0002-trace-one-page-request.md)

> If anything is unclear, ask your teacher in this session. There is no quiz;
> the goal is a working mental model.

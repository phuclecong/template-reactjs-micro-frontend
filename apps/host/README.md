# `host` — the Host application

The Host is the independently deployed application the user opens. It owns the
App shell, the route table, identity and auth, every Refine provider, the
Profile and Settings pages, the live SSE transport, and the design tokens +
preflight. It composes the tasks and admin Remotes at runtime through Module
Federation; it ships no fallback copy of a Remote page.

| Concern it owns                                                                                                                                                                                            | What it composes                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| App shell + sidebar, navigation intent prefetch, route table, auth pages + guards, every Refine provider, Profile, Settings, MSW worker, live SSE transport + live status store, design tokens + preflight | The tasks Remote (`./DashboardPage`, `./TasksPage`) and the admin Remote (`./UsersPage`, `./RolesPage`) via runtime dynamic imports |

It may import from the workspace packages, but never the reverse:

| Package                      | What it owns                                                                                                                                                                                                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/remote-contract` | The Federation contract: Remote names, Exposed modules, prop shapes, and Shared dependencies                                                                                                                                                                                             |
| `@workspace/ui`              | Presentational primitives (Button, Dialog, Field, Sidebar, …) and the theme contract (`@workspace/ui/theme.css`)                                                                                                                                                                         |
| `@workspace/shared-lib`      | Shared table and write infra: React Router-coupled `useTableShell`, `createTableUrlAdapter`, the bulk-action lifecycle (`useBulkActions`, `useClearIntent`), `RetryableLazy`/`lazyWithRetry`, `useIntentPrefetch`, table parts. It has no domain knowledge and never imports `apps/host` |
| `@workspace/api`             | The OpenAPI contract, zod schemas, and the MSW-backed mock API                                                                                                                                                                                                                           |
| `@workspace/date-utils`      | Dependency-free local-day ↔ UTC-instant helpers shared by the API, UI, and URL/filter adapters (ADR-0007)                                                                                                                                                                                |
| `@workspace/observability`   | Logger, Analytics session, Business events, error reporting, web vitals                                                                                                                                                                                                                  |

## Stack

React Router 7 · React 19 · Vite · [Refine](https://refine.dev) (the single
data/auth backbone) · TanStack Query / Table · react-hook-form + zod · i18next
(en/vi) · MSW (mock API) · Tailwind / shadcn · `@module-federation/vite`.

## Layout

| Directory         | What lives there                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `src/`            | Entry (`main.tsx`), the `App` router tree, and the `providers` tree                                                        |
| `src/routes/`     | Host-owned route components, the auth guards, the app-shell layout, and `route-loaders.ts`                                 |
| `src/components/` | Cross-cutting shell — `AppShell`, `AppSidebar`, `IntentLink`, theme provider, page skeletons                               |
| `src/pages/`      | Host-owned vertical slices only: `auth/`, `profile/`, `settings/` (Dashboard, Tasks, Users, and Roles live in the Remotes) |
| `src/providers/`  | Every Refine provider — data, live, auth, access-control, i18n, notifications, audit                                       |
| `src/utils/`      | Auth transport, i18n engine + Host translation slices, mock worker, HTTP/currency helpers                                  |
| `src/types/`      | `remotes.d.ts`, which imports `@workspace/remote-contract/ambient` so the Remote Exposed modules typecheck                 |
| `test/`           | Vitest unit tests, one per provider/utility; Remote modules are aliased to stubs in `vitest.config.ts`                     |
| `e2e/`            | Playwright specs and shared helpers; the suite drives the composed Host and both Remotes                                   |

## Routing

`src/routes/route-loaders.ts` is the single source of truth for dynamic route
imports and intent prefetch. Host-owned routes use `import("@/routes/…")`;
Remote routes use a literal federation import. `App.tsx` wraps each lazy route
in `RetryableLazy`, so a failed chunk or Remote entry renders a retry surface
and the shell survives.

| Route                                     | Renders                                                          | Owner        |
| ----------------------------------------- | ---------------------------------------------------------------- | ------------ |
| `/`                                       | Redirects to `/dashboard`                                        | Host         |
| `/login`, `/register`, `/forgot-password` | Auth forms (`pages/auth`)                                        | Host         |
| `/reset-password`                         | Reset form; public so an emailed link always opens               | Host         |
| `/dashboard`                              | tasks Remote `./DashboardPage`; the Host passes `{ liveStatus }` | tasks Remote |
| `/tasks`                                  | tasks Remote `./TasksPage`                                       | tasks Remote |
| `/users`                                  | admin Remote `./UsersPage`                                       | admin Remote |
| `/roles`                                  | admin Remote `./RolesPage`                                       | admin Remote |
| `/profile`                                | `ProfileView` (name, read-only email/Roles, password)            | Host         |
| `/settings`                               | `SettingsView` (theme, locale, currency)                         | Host         |

Authenticated routes share `src/routes/app-shell-layout.tsx`, which renders the
sidebar + App shell around the routed page. A `<ProtectedRoute>` guard bounces
unauthenticated visitors to `/login`, and `<RedirectIfAuthed>` bounces
authenticated visitors away from the auth pages.

## Composition and lazy loading

The federation config (`vite.config.ts`) declares `tasks` and `admin` as
remotes, reads their entry URLs from `VITE_REMOTE_TASKS_URL` and
`VITE_REMOTE_ADMIN_URL` (local defaults `http://localhost:5174/remoteEntry.js`
and `http://localhost:5175/remoteEntry.js`), and sets
`shareStrategy: "loaded-first"`.

- **No Remote entry loads at startup.** `route-loaders.ts` holds literal dynamic
  imports; nothing a route does not need is imported at module evaluation. The
  Playwright `loading.spec.ts` asserts a cold document touches neither Remote
  origin.
- **Intent prefetch.** `IntentLink` (sidebar and identity menu) calls
  `prefetchRoute` on hover, keyboard focus, or pointer down. It shares the exact
  loader the route uses, so intent warms the Remote entry, manifest, and chunks.
- **Provider sharing.** React, React DOM, React Router, Refine
  core/router, TanStack Query, i18next, and react-i18next are singleton Shared
  dependencies on both sides, so a Remote renders inside this provider tree
  rather than creating a second one.
- **Live status across the boundary.** The live transport stays in the Host.
  `/dashboard` renders `DashboardRoute`, which reads `useLiveStatus()` and passes
  `{ liveStatus }` to the Remote's `./DashboardPage` — the only Exposed module
  with props.

## Feature folders

Each Host-owned user-facing feature is a vertical slice under
`src/pages/<feature>/` (ADR-0006): an `index.tsx` view as the public entry, with
`components/`, `hooks/`, and `utils/` added only where needed. The Host keeps
only the slices that depend on its shell and providers:

| Feature    | Shape                                                          |
| ---------- | -------------------------------------------------------------- |
| `auth`     | Login / Register / Forgot / Reset forms (inline, no dialogs)   |
| `profile`  | Self-service name edit, read-only email/Roles, password change |
| `settings` | Theme, locale, and currency controls; no table                 |

Dashboard, Tasks, Users, and Roles are Remote features. The Host keeps no copy
of them and no feature-specific widths or loading copy: the generic
`TablePageSkeleton` is the only fallback for a Remote route boundary.

## Data and providers

Refine is the single backbone for cross-cutting concerns (ADR-0002); everything
is wired once in `src/providers/index.tsx` and pages fetch through Refine hooks
(`useList`, `useGetIdentity`, `useCustomMutation`, …). Remotes use the same
singleton instance and therefore the same QueryClient.

| Provider                  | What it does                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-provider`           | `simple-rest` pointed at `VITE_API_URL` (or `/api` in mock mode); attaches the in-memory access token                                                             |
| `live-provider`           | Custom SSE LiveProvider (`EventSource`) that feeds Refine's `useSubscription` (ADR-0027)                                                                          |
| `auth-provider`           | Login/register/logout via the auth transport; in-memory token + user                                                                                              |
| `access-control-provider` | Role-based: holding the Administrator Role grants all; other Roles may list Users and Roles, cannot import Tasks, and otherwise act on their own Tasks (ADR-0026) |
| `notification-provider`   | Refine's notification bus → sonner toasts                                                                                                                         |
| `i18n-provider`           | Delegates to the shared i18next engine (ADR-0004)                                                                                                                 |
| `audit-log-provider`      | Stub with a real interface; echoes writes, no persistence yet                                                                                                     |

**Mock vs. real backend.** With `VITE_API_URL` unset, the app runs fully against
an in-browser MSW worker (started on the first `/api` request by
`src/utils/mock-worker.ts`, which dynamically imports `src/utils/msw.ts`). Set
`VITE_API_URL` and the app calls the real backend at that origin directly (CORS
must be enabled on the backend).

**Live updates.** The Dashboard subscribes to `resources/tasks` through the
custom SSE provider (ADR-0027); a Task write publishes an event and the
Dashboard refetches its summary. In mock mode MSW's `sse()` handler serves
`/api/events` from a simulated activity loop, so the charts move without a
second client. Set `VITE_MOCK_LIVE_ACTIVITY=false` to disable that loop (the
Playwright suite does this and drives the mutation itself). The `/api/events`
stream authenticates with an `access_token` query parameter because native
`EventSource` cannot set headers; a real backend may prefer a cookie or a
short-lived stream token.

## Auth

Client-side auth (ADR-0003): the auth forms call the auth transport
(`utils/auth-client.ts`) and the provider holds the access token in memory —
never `localStorage`. There is no server, so there is no httpOnly cookie. The
session is mirrored to `sessionStorage` (not `localStorage`), so a reload keeps
the user signed in while closing the tab ends the session.

Password login and Google sign-in share one success path:

- **`src/providers/auth-provider.ts`** calls `utils/auth-client.ts` and holds the
  token/user in memory. `login` accepts either `{ email, password }` or
  `{ idToken }`; an ID token calls `googleLogin` (`POST /auth/google`) and
  persists the session exactly like a password login.
- **`src/pages/auth/components/google-sign-in-button.tsx`** is the shared Google
  control rendered by both `LoginForm` and `RegisterForm`; it uses Refine's
  `useLogin({ idToken })` hook.
- **`src/routes/protected-route.tsx`** gates navigation.

Google sign-in has three configurations (the full table and Google Cloud setup
are in [the deployment guide](../../docs/deployment.md#google-sign-in)):

- **Real** — `VITE_GOOGLE_CLIENT_ID` set: the component dynamically imports the
  Google Identity Services adapter, initializes with the client ID, and renders
  Google's own button. A script failure surfaces a translated inline error while
  the password form stays usable. The client ID is public, needs no client
  secret, and the app origin must be listed under Google's authorized JavaScript
  origins. See [ADR-0025](../../docs/adr/0025-google-sign-in-gis-id-tokens.md).
- **Demo** — client ID unset and `VITE_API_URL` unset: a "Continue with Google
  (demo)" button signs in as the fixed in-memory identity `google@example.com`
  (Grace Google) with no Google Cloud project required.
- **Hidden** — client ID unset and `VITE_API_URL` set: no Google UI renders, so
  a real-backend deployment never shows a control that cannot work; a warning is
  logged in development.

The demo path is gated on a compile-time `VITE_API_URL` read (ADR-0024), so
real-backend builds contain no demo credential.

## i18n

Client-side i18next (ADR-0004), resolved without a URL segment. The Host owns
the engine and its own dictionaries in `utils/translations/en.ts` and `vi.ts`:
common, combobox, datePicker, dateRange, table, shell, login, google,
forgotPassword, resetPassword, register, profile, settings, error, and
validation. `vi` is typed `Translation = typeof en`, so the two must share every
key — drift fails typecheck. Add both whenever you add user-facing Host strings.

Each Remote owns its own translation slices and registers them into the shared
i18next instance from its Exposed page (see
[`apps/tasks`](../tasks/README.md) and [`apps/admin`](../admin/README.md)). The
Host never imports a Remote's translation files and never calls `init` on a
Remote's behalf.

## Commands

Run from the repo root with `--filter`:

| Command                                | What it does                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter host dev`               | Start the Vite dev server on 5173.                                                                                        |
| `pnpm --filter host build`             | Production build (`tsc -b && vite build`).                                                                                |
| `pnpm --filter host preview`           | Serve the production build on 4173.                                                                                       |
| `pnpm --filter host typecheck`         | `tsc -b`.                                                                                                                 |
| `pnpm --filter host lint`              | ESLint.                                                                                                                   |
| `pnpm --filter host format`            | Prettier.                                                                                                                 |
| `pnpm --filter host test`              | Vitest unit tests.                                                                                                        |
| `pnpm --filter host test:e2e`          | Playwright end-to-end tests against the composed Host + both Remotes.                                                     |
| `pnpm --filter host perf`              | Build, then check the Host's per-route JS/CSS byte budgets.                                                               |
| `pnpm --filter host perf:startup`      | Assert the built Host fetches no Remote entry at startup.                                                                 |
| `pnpm --filter host verify:real-build` | Build both modes and verify no MSW chunk ships in the real-backend build, and that the federation sharing contract holds. |

`pnpm --filter host test:e2e` uses `apps/host/playwright.config.ts`, whose
`webServer` array starts `tasks` (5174), `admin` (5175), and `host` (5173)
before the suite runs. The Host's Vitest suite aliases the Remote module
specifiers to stubs (`test/stubs/`); the Remote suites and the composed e2e
cover the real pages.

## Deployment

The Host is one of three Vercel projects. See
[`docs/deployment.md`](../../docs/deployment.md) for environment variables,
caching/CORS, publish order, and rollback.

# `tasks` — the tasks Remote

The tasks Remote is an independently built and deployed front end that owns the
Dashboard and Tasks features. It publishes two **Exposed modules** for the Host
to render inside its shell and provider tree. It does not own routing,
providers, or the App shell.

## Exposed modules

The mapping is declared in `vite.config.ts` through `defineExposes("tasks", …)`
from [`@workspace/remote-contract`](../../packages/remote-contract/src/index.ts),
so a missing, extra, or renamed expose is a type error and fails the CI manifest
check.

| Exposed module    | Expose file                      | Rendered at  |
| ----------------- | -------------------------------- | ------------ |
| `./DashboardPage` | `src/exposed/dashboard-page.tsx` | `/dashboard` |
| `./TasksPage`     | `src/exposed/tasks-page.tsx`     | `/tasks`     |

`./DashboardPage` is the only Remote expose that accepts props:
`DashboardPageProps = { liveStatus: LiveStatus }`. The Host owns the live SSE
transport and passes its connection status across the federation boundary; the
Remote renders it and never creates a stream itself.

Each expose file imports `@/i18n` and `@/styles/remote.css` so both are in the
expose graph and run before the page paints.

## What it owns

| Area              | Location                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Dashboard feature | `src/pages/dashboard/` — KPI cards, Recharts charts, `useTaskSummary`, chart utilities                 |
| Tasks feature     | `src/pages/tasks/` — table, filters, bulk actions, import/export, dialogs, hooks, URL/filter utilities |
| Page skeletons    | `src/components/page-skeletons.tsx` — Dashboard and Tasks shapes using this Remote's column widths     |
| Translations      | `src/i18n/en.ts` + `src/i18n/vi.ts` — the `tasks`, `taskDialog`, and `dashboard` slices (en/vi)        |
| i18n registration | `src/i18n.ts` — `addResourceBundle` for each locale into the Host's shared i18next instance            |
| Styling           | `src/styles/remote.css` — this Remote's utility stylesheet                                             |
| Tests             | `test/` — Vitest suites for the features and exposed pages                                             |
| Perf budget       | `perf-budgets.json` — per-Exposed-module JS/CSS budgets used by `pnpm --filter tasks perf`             |

## What it must not own

- No router, route table, or navigation. The Host owns the URL table;
  Remotes render as route elements.
- No providers: no Refine, QueryClient, auth, access-control, notification, or
  theme provider. The Remote uses the Host's singletons.
- No App shell, sidebar, headers, or cross-feature layout.
- No calls to `i18n.init`; the Host owns initialization, default locale, and
  persistence.
- No design-token values or preflight. Those are the Host's contract.
- No live transport. Dashboard status arrives as a prop.

## CSS contract

`src/styles/remote.css` is the Remote's entire stylesheet:

```css
@import "@workspace/ui/theme.css";
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(remote-utilities);

@source "../**/*.{ts,tsx}";
@source "../../../../packages/ui/src/**/*.{ts,tsx}";
@source "../../../../packages/shared-lib/src/**/*.{ts,tsx}";
@source "../../../../packages/date-utils/src/**/*.{ts,tsx}";
@source "../../../../packages/api/src/**/*.{ts,tsx}";
```

- `@workspace/ui/theme.css` maps the Host's CSS variables to Tailwind names;
  the Host owns the actual `:root` / `.dark` values.
- No preflight and no token values: a Remote must not reset the Host or ship a
  second palette, so `bg-primary` and friends resolve against the Host at
  runtime.
- Utilities are emitted into the `remote-utilities` layer, which the Host's
  `globals.css` orders below its own `utilities`. This keeps a Remote rule such
  as `.hidden` from beating a Host `md:block` on the shell.
- `@source` scans this Remote's sources **and the shared packages it renders**
  (`packages/ui`, `packages/shared-lib`, `packages/date-utils`, `packages/api`).
  Without those globs, classes used only by shared components (for example
  `aria-invalid`, `data-open`, focus rings, and `peer-` variants) would be
  missing from the Remote stylesheet. The Host's `@source not` exclusions for
  tests/specs/stories and Storybook-only primitives are mirrored.

The expose graph imports this stylesheet, so the federation preload helper
associates it with the expose and waits for it before executing the page.

## Translations

`src/i18n.ts` registers the `tasks`, `taskDialog`, and `dashboard` slices for
`en` and `vi` with `i18n.addResourceBundle(lng, "translation", slice, true, true)`
on the shared instance. Registration is idempotent and safe before the Host has
finished initializing: the module waits for the `initialized` event when needed.
Keep every user-facing string in both dictionaries; `vi` is typed against `en`.

## Commands

| Command                         | What it does                                                     |
| ------------------------------- | ---------------------------------------------------------------- |
| `pnpm --filter tasks dev`       | Start the Remote dev server on 5174 (HMR target for Host).       |
| `pnpm --filter tasks build`     | Production build (`tsc -b && vite build`).                       |
| `pnpm --filter tasks preview`   | Serve the production build on 4174 (Host CORS).                  |
| `pnpm --filter tasks typecheck` | `tsc -b`.                                                        |
| `pnpm --filter tasks lint`      | ESLint.                                                          |
| `pnpm --filter tasks format`    | Prettier.                                                        |
| `pnpm --filter tasks test`      | Vitest unit tests.                                               |
| `pnpm --filter tasks perf`      | Build, then check each Exposed module against its JS/CSS budget. |

Root `pnpm dev` starts this Remote alongside the Host and the admin Remote.
Opening http://localhost:5174/ directly shows a placeholder page: this Remote is
a hot-reload target, not a standalone data app, because its pages use the Host's
router, Refine, and i18n providers.

## Tests

The Vitest suite lives in `test/` and covers the Dashboard and Tasks features,
the exposed pages, the translation wiring, and the skeletons. There is no
per-Remote Playwright suite: the composed Host suite in
[`apps/host/e2e`](../host/e2e) is the behavioural seam and starts this Remote
itself.

## Deployment

This Remote is its own Vercel project at a stable URL. See
[`docs/deployment.md`](../../docs/deployment.md). To add another Remote, follow
[`docs/adding-a-remote.md`](../../docs/adding-a-remote.md).

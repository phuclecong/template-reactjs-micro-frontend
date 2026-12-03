# `admin` — the admin Remote

The admin Remote is an independently built and deployed front end that owns the
Users and Roles features. It publishes two **Exposed modules** for the Host to
render inside its shell and provider tree. It does not own routing, providers,
or the App shell.

## Exposed modules

The mapping is declared in `vite.config.ts` through `defineExposes("admin", …)`
from [`@workspace/remote-contract`](../../packages/remote-contract/src/index.ts),
so a missing, extra, or renamed expose is a type error and fails the CI manifest
check.

| Exposed module | Expose file                  | Rendered at |
| -------------- | ---------------------------- | ----------- |
| `./UsersPage`  | `src/exposed/users-page.tsx` | `/users`    |
| `./RolesPage`  | `src/exposed/roles-page.tsx` | `/roles`    |

Both pages take no props beyond the contract's empty prop shapes
(`UsersPageProps`, `RolesPageProps`). Access control is the Host's: the Host's
`access-control-provider` decides whether the current User may reach the route.

Each expose file imports `@/i18n` and `@/styles/remote.css` so both are in the
expose graph and run before the page paints.

## What it owns

| Area              | Location                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| Users feature     | `src/pages/users/` — table, filters, URL/filter utilities                                      |
| Roles feature     | `src/pages/roles/` — table, form drawer, bulk actions, filters, hooks, URL/filter utilities    |
| Page skeletons    | `src/components/page-skeletons.tsx` — Users and Roles shapes using this Remote's column widths |
| Translations      | `src/i18n/en.ts` + `src/i18n/vi.ts` — the `users` and `roles` slices (en/vi)                   |
| i18n registration | `src/i18n.ts` — `addResourceBundle` for each locale into the Host's shared i18next instance    |
| Styling           | `src/styles/remote.css` — this Remote's utility stylesheet                                     |
| Tests             | `test/` — Vitest suites for the features, exposed pages, skeletons, and URL state              |
| Perf budget       | `perf-budgets.json` — per-Exposed-module JS/CSS budgets used by `pnpm --filter admin perf`     |

## What it must not own

- No router, route table, or navigation. The Host owns the URL table;
  Remotes render as route elements.
- No providers: no Refine, QueryClient, auth, access-control, notification, or
  theme provider. The Remote uses the Host's singletons.
- No App shell, sidebar, headers, or cross-feature layout.
- No calls to `i18n.init`; the Host owns initialization, default locale, and
  persistence.
- No design-token values or preflight. Those are the Host's contract.
- No live transport or auth session handling.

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

`src/i18n.ts` registers the `users` and `roles` slices for `en` and `vi` with
`i18n.addResourceBundle(lng, "translation", slice, true, true)` on the shared
instance. Registration is idempotent and safe before the Host has finished
initializing: the module waits for the `initialized` event when needed. Keep
every user-facing string in both dictionaries; `vi` is typed against `en`.

## Commands

| Command                         | What it does                                                     |
| ------------------------------- | ---------------------------------------------------------------- |
| `pnpm --filter admin dev`       | Start the Remote dev server on 5175 (HMR target for Host).       |
| `pnpm --filter admin build`     | Production build (`tsc -b && vite build`).                       |
| `pnpm --filter admin preview`   | Serve the production build on 4175 (Host CORS).                  |
| `pnpm --filter admin typecheck` | `tsc -b`.                                                        |
| `pnpm --filter admin lint`      | ESLint.                                                          |
| `pnpm --filter admin format`    | Prettier.                                                        |
| `pnpm --filter admin test`      | Vitest unit tests.                                               |
| `pnpm --filter admin perf`      | Build, then check each Exposed module against its JS/CSS budget. |

Root `pnpm dev` starts this Remote alongside the Host and the tasks Remote.
Opening http://localhost:5175/ directly shows a placeholder page: this Remote is
a hot-reload target, not a standalone data app, because its pages use the Host's
router, Refine, and i18n providers.

## Tests

The Vitest suite lives in `test/` and covers the Users and Roles features, the
exposed pages, the translation wiring, the skeletons, and URL state. There is no
per-Remote Playwright suite: the composed Host suite in
[`apps/host/e2e`](../host/e2e) is the behavioural seam and starts this Remote
itself.

## Deployment

This Remote is its own Vercel project at a stable URL. See
[`docs/deployment.md`](../../docs/deployment.md). To add another Remote, follow
[`docs/adding-a-remote.md`](../../docs/adding-a-remote.md).

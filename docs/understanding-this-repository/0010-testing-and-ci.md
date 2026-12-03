# 0010 — Testing and CI

**Outcome:** you know which test layer catches which class of bug, and which
command to run before pushing.
**Time:** ~12 minutes.

## The layers

| Layer               | Tool                            | What it proves                                         |
| ------------------- | ------------------------------- | ------------------------------------------------------ |
| Unit / component    | Vitest (per workspace)          | Feature logic, hooks, utilities, providers             |
| UI primitives       | Storybook + test-runner         | Presentational components and interactions             |
| End-to-end          | Playwright (Host suite)         | The composed Host + both Remotes in a browser          |
| Contract guards     | Vitest inside `remote-contract` | Built manifests and Host imports match the contract    |
| Build verification  | Node scripts                    | Real-backend build, sharing contract, startup laziness |
| Performance budgets | Node scripts                    | Bundle bytes and no Remote request at startup          |
| Composed preview    | `node:test`                     | Production caching, CORS, SPA fallback semantics       |

## Vitest: one suite per workspace

Every workspace has its own `vitest.config.ts` and `test/` directory.

- `packages/*` tests cover shared logic.
- `apps/tasks/test` and `apps/admin/test` cover their real features and exposed
  pages.
- `apps/host/test` covers Host providers, routes, and utilities.

A special Host detail: the federated specifiers (`tasks/TasksPage`,
`admin/RolesPage`, …) only exist in a Vite/Module Federation build. Host unit
tests alias each one to a stub in
[`apps/host/vitest.config.ts`](../../apps/host/vitest.config.ts). The real
Remote pages are covered by the Remote suites and by Playwright; the Host tests
never load a real Remote.

Run:

```bash
pnpm test                              # scripts test + every workspace
pnpm --filter tasks test               # one workspace
pnpm --filter host test                # Host only
```

## Playwright: the behavioural seam

[`apps/host/playwright.config.ts`](../../apps/host/playwright.config.ts) starts
**tasks (5174), admin (5175), and host (5173)** before the suite runs. The specs
in `apps/host/e2e/` drive the real composed app.

They cover the things unit tests cannot:

- a Remote renders inside the Host shell (`remote-tasks.spec.ts`,
  `remote-admin.spec.ts`),
- a cold document requests nothing from the Remote origins
  (`loading.spec.ts`),
- auth, profile, password reset, settings,
- tables, filters, bulk actions, import/export, virtualization,
- accessibility (`tasks-a11y.spec.ts`, `roles-a11y.spec.ts`),
- chunk failure and blocked Remote behaviour.

```bash
pnpm test:e2e          # headless, all specs
pnpm test:e2eui        # Playwright UI mode
```

## Storybook: primitives in isolation

`packages/ui` has stories and interaction tests for the design-system
primitives. CI runs `test-storybook:ci` against a static build.

```bash
pnpm storybook
pnpm build-storybook
pnpm --filter @workspace/ui test-storybook:ci
```

## The guards that are not "tests"

These are the repo-specific gates you must know:

```bash
pnpm build
pnpm --filter @workspace/remote-contract verify:manifests
pnpm --filter host verify:real-build
pnpm perf
pnpm test:scripts
```

- `verify:manifests` — each built Remote exposes exactly the contract's modules,
  and the Host's literal imports match the contract.
- `verify:real-build` — builds both modes, confirms no MSW chunk in the real
  build, and checks the shared-singleton contract from the built manifests.
- `pnpm perf` — Host, tasks, and admin bundle budgets plus the Host startup
  assertion (no Remote entry at startup).
- `pnpm test:scripts` — the composed preview server's caching/CORS/fallback
  rules.

## CI order

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs, in order:

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm build
verify:manifests
verify:real-build
Storybook interaction tests
pnpm perf
```

Then a separate job runs `pnpm --filter host test:e2e` in Chromium.

The order is deliberate: cheap static checks fail first; build-dependent
contract and bundle checks only run once there is an artifact.

## What to run for a given change

| You changed…                       | Minimum before pushing                             |
| ---------------------------------- | -------------------------------------------------- |
| A shared utility or hook           | `pnpm --filter <pkg> test`, `pnpm typecheck`       |
| A feature in one Remote            | `pnpm --filter <remote> test`, `pnpm typecheck`    |
| A Host provider or route           | `pnpm --filter host test`, `pnpm typecheck`        |
| The Federation contract or a route | `pnpm typecheck`, `pnpm build`, `verify:manifests` |
| Shared dependencies or Vite config | `pnpm build`, `verify:real-build`                  |
| Anything that could change bytes   | `pnpm perf`                                        |
| User-visible behavior              | the relevant Playwright spec                       |

## Primary source

- [Vitest guide](https://vitest.dev/guide/)
- [Playwright intro](https://playwright.dev/docs/intro)
- [CI workflow](../../.github/workflows/ci.yml)
- [ADR-0010 — performance measured on production builds](../adr/0010-performance-measured-on-production-builds.md)

## Next

[0011 — Deploying and operating the three apps](./0011-deploy-and-operate.md)

> Ask your teacher to map a specific CI failure to the gate that owns it.

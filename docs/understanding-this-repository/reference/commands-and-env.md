# Commands, ports, and environment

## Ports

| App     | Dev  | Preview | Role   |
| ------- | ---- | ------- | ------ |
| `host`  | 5173 | 4173    | Host   |
| `tasks` | 5174 | 4174    | Remote |
| `admin` | 5175 | 4175    | Remote |

Open only `http://localhost:5173` (dev) or `http://localhost:4173` (composed
preview). Remote origins serve a placeholder page when opened directly.

## Root commands

| Command                | What it does                                                        |
| ---------------------- | ------------------------------------------------------------------- |
| `pnpm i`               | Install every workspace                                             |
| `pnpm dev`             | Start Host + both Remotes (Turbo)                                   |
| `pnpm build`           | Build all three apps                                                |
| `pnpm lint`            | ESLint across the monorepo                                          |
| `pnpm typecheck`       | `tsc` across the monorepo                                           |
| `pnpm test`            | Composed-server tests, then Vitest in every workspace               |
| `pnpm test:scripts`    | `scripts/serve-composed.mjs` tests                                  |
| `pnpm test:e2e`        | Playwright composed suite                                           |
| `pnpm test:e2eui`      | Playwright UI mode                                                  |
| `pnpm perf`            | Host/tasks/admin budgets + Host startup assertion                   |
| `pnpm serve:composed`  | Serve the three production builds on 4173/4174/4175                 |
| `pnpm format`          | Prettier                                                            |
| `pnpm storybook`       | Storybook for `packages/ui`                                         |
| `pnpm build-storybook` | Static Storybook                                                    |
| `pnpm view-openapi`    | Swagger UI for `packages/api/openapi.yaml`                          |

## Per-app commands

```bash
pnpm --filter host  dev | build | preview | lint | typecheck | test | test:e2e | perf | perf:startup | verify:real-build
pnpm --filter tasks dev | build | preview | lint | typecheck | test | perf
pnpm --filter admin dev | build | preview | lint | typecheck | test | perf
```

## Contract and verification commands

```bash
pnpm build
pnpm --filter @workspace/remote-contract verify:manifests
pnpm --filter host verify:real-build
pnpm --filter host perf:startup
pnpm test:scripts
```

## Environment variables

Vite inlines `VITE_*` at build time; changing one requires rebuilding the app
that reads it.

| Variable                  | Read by | Purpose                                                              |
| ------------------------- | ------- | -------------------------------------------------------------------- |
| `VITE_REMOTE_TASKS_URL`   | Host    | tasks entry URL (default `http://localhost:5174/remoteEntry.js`)     |
| `VITE_REMOTE_ADMIN_URL`   | Host    | admin entry URL (default `http://localhost:5175/remoteEntry.js`)     |
| `VITE_API_URL`            | all apps| real backend origin; unset → in-browser MSW mock at `/api`           |
| `VITE_GOOGLE_CLIENT_ID`   | Host    | public Google OAuth client ID; enables real GIS button               |
| `VITE_MOCK_LIVE_ACTIVITY` | Host    | `false` disables the mock Task activity simulator (mock mode only)   |

`turbo.json` lists the first four in `globalEnv`, so changing them invalidates
cached builds.

Real-backend mode needs `VITE_API_URL` on **Host, tasks, and admin**: each app
bundles its own copy of the API helper.

## Demo accounts

| Email                | Password     | Roles            |
| -------------------- | ------------ | ---------------- |
| `admin@example.com`  | `adminpass`  | Administrator    |
| `member@example.com` | `memberpass` | Member           |
| `bob@example.com`    | `bobpass`    | Member + Manager |

## Composed preview

```bash
VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \
VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \
pnpm build
pnpm serve:composed
```

## Troubleshooting dev

| Symptom                                    | Check                                                      |
| ------------------------------------------ | ---------------------------------------------------------- |
| Remote page blank / retry surface          | Is the Remote dev server up on 5174/5175? Is the Host env URL right? |
| Remote changes do not hot-update           | Use `dev: { remoteHmr: "full-reload" }` in the Remote config |
| Login says invalid but credentials are right | MSW worker failed to start; check the console and `/api` requests |
| Real backend calls go to `/api`            | `VITE_API_URL` missing on that app’s build                 |
| CORS error loading Remote                  | Remote preview allows only `http://localhost:4173`         |
| Table reload loses filters                 | The URL adapter or `parseUrl`/`buildUrl` identity drifted    |

## Links

- [Course index](../README.md)
- [Root README](../../../README.md)
- [Deployment guide](../../deployment.md)

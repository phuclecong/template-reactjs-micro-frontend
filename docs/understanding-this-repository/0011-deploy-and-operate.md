# 0011 — Deploying and operating the three apps

**Outcome:** you can explain why there are three deployments, what each
environment variable does, and why caching, CORS, publish order, and rollback
are part of the architecture.
**Time:** ~12 minutes.

## Three projects, three stable URLs

Each app is a separate Vercel project built from the same repository:

| App     | Root directory | Build command               | Output |
| ------- | -------------- | --------------------------- | ------ |
| `host`  | `apps/host`    | `pnpm --filter host build`  | `dist` |
| `tasks` | `apps/tasks`   | `pnpm --filter tasks build` | `dist` |
| `admin` | `apps/admin`   | `pnpm --filter admin build` | `dist` |

Each gets a **stable production URL**. The Host resolves Remote entries from
those URLs at build time, so redeploying a Remote does not rebuild the Host.

There is no SPA rewrite on the Remotes. A missing chunk must return a real
`404`, not `index.html` with a `200` — HTML served as a module produces a
misleading MIME error and hides deployment problems.

## Environment variables are build-time

Vite inlines `VITE_*` values. Changing one requires rebuilding the app that reads
it. `turbo.json` lists them in `globalEnv` so a changed value invalidates the
Turborepo cache.

| Variable                  | Host  | Remotes | Purpose                                                        |
| ------------------------- | :---: | :-----: | -------------------------------------------------------------- |
| `VITE_REMOTE_TASKS_URL`   |  yes  |         | tasks entry URL, embedded in the Host bundle                   |
| `VITE_REMOTE_ADMIN_URL`   |  yes  |         | admin entry URL, embedded in the Host bundle                   |
| `VITE_API_URL`            | yes\* |  yes\*  | real backend origin; unset means the in-browser MSW mock       |
| `VITE_GOOGLE_CLIENT_ID`   | opt.  |         | public Google OAuth client ID; no client secret                |
| `VITE_MOCK_LIVE_ACTIVITY` | opt.  |         | mock-only simulated Task activity; ignored with `VITE_API_URL` |

\* Real-backend mode requires `VITE_API_URL` on **all three** builds. Each app
bundles its own copy of the API helper; setting it only on the Host is a common
mistake that leaves Remote pages calling the wrong origin.

A production Host build with a Remote URL unset falls back to localhost and logs
a warning. That fallback is for local/CI only; a deployed bundle using it cannot
load the Remote.

## Caching and CORS are release contracts

| Path                                                  | Cache-Control                          | CORS               |
| ----------------------------------------------------- | -------------------------------------- | ------------------ |
| `remoteEntry.js`, `mf-manifest.json`, `mf-stats.json` | `no-cache, must-revalidate, max-age=0` | pinned Host origin |
| `/assets/*`                                           | `public, max-age=31536000, immutable`  | pinned Host origin |
| `/`, `/index.html`                                    | `no-cache`                             | none               |

Two failure modes this prevents:

- A long-cached `remoteEntry.js` serves stale code after a release.
- A missing `Access-Control-Allow-Origin` blocks the cross-origin Remote load
  entirely.

The Remote configs pin **one** Host origin (the placeholder
`https://host.example.com` until you set the real one). `Access-Control-Allow-Origin: *`
is deliberately not used: it lets any origin embed and execute the chunks,
removes an allowlist as defence in depth, and hides an environment mismatch
instead of failing visibly.

## Publish order

Hashed assets must exist before the stable entry and manifest point at them:

1. Build (`assets/*` get new hashes).
2. Publish the `assets/` directory.
3. Verify every asset referenced by `dist/mf-manifest.json` exists.
4. Publish `remoteEntry.js`, `mf-manifest.json`, `mf-stats.json`.
5. Promote the stable alias (atomic on Vercel).

Rollback is the reverse alias move: promote the previous deployment. Hashed
assets coexist by hash, so the old entry keeps working. No Host rebuild is
needed to roll a Remote back at the same stable URL.

## Local composed preview

To verify the production build and the deployment semantics locally:

```bash
VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \
VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \
pnpm build

pnpm serve:composed
# Host   http://localhost:4173
# tasks  http://localhost:4174
# admin  http://localhost:4175
```

[`scripts/serve-composed.mjs`](../../scripts/serve-composed.mjs) discovers the
apps under `apps/*`, reads each `preview.port`, and applies Host SPA fallback,
no fallback on Remotes, revalidated entry/manifest files, immutable assets, and
Host CORS. Adding a Remote needs no edit there.

## What is deferred

Preview Host → preview Remote composition is not implemented. A preview Host
points at production Remotes by default. The documented extension point is
runtime Remote resolution (a small `/config.json` read before loading federated
modules, then `registerRemotes`), which would avoid rebuilds for preview
composition and alias-free rollback.

## Primary source

- [`docs/deployment.md`](../deployment.md)
- [ADR-0029 — Remotes deploy independently at stable URLs](../adr/0029-independent-remote-deployment.md)
- [Vercel documentation](https://vercel.com/docs)

## Next

[0012 — Change recipes](./0012-change-recipes.md)

> Ask your teacher to walk the publish order against a real `dist/` directory
> once; the manifest-to-asset relationship becomes obvious.

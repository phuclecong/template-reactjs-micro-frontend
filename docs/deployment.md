# Deployment

This repository is a Turborepo monorepo with three independently deployable
React (Vite) applications:

| App     | Role   | Root directory | Build command               | Output | Preview port |
| ------- | ------ | -------------- | --------------------------- | ------ | ------------ |
| `host`  | Host   | `apps/host`    | `pnpm --filter host build`  | `dist` | 4173         |
| `tasks` | Remote | `apps/tasks`   | `pnpm --filter tasks build` | `dist` | 4174         |
| `admin` | Remote | `apps/admin`   | `pnpm --filter admin build` | `dist` | 4175         |

Each is a static build. The Host composes the Remotes at runtime over Module
Federation, so the three are deployed as three separate projects and each gets
its own stable URL. They do not need to be deployed together. A fourth Remote
follows the same rules; the step-by-step procedure is in
[adding-a-remote.md](adding-a-remote.md).

> **Status:** no production environment is provisioned in this repository, and
> none is created by the tooling. This document describes how to deploy the
> three apps to [Vercel](https://vercel.com) when projects are set up. CI (see
> [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs lint,
> typecheck, unit tests, build, the federation manifest guard
> (`pnpm --filter @workspace/remote-contract verify:manifests`),
> `pnpm --filter host verify:real-build`, Storybook interaction tests,
> performance budgets, and Playwright e2e on every PR, but does **not** deploy.

## Vercel projects

Create one Vercel project per app, all from the same repository:

1. **Host.** Root directory `apps/host`, build command
   `pnpm --filter host build`, output directory `dist`.
2. **tasks Remote.** Root directory `apps/tasks`, build command
   `pnpm --filter tasks build`, output directory `dist`.
3. **admin Remote.** Root directory `apps/admin`, build command
   `pnpm --filter admin build`, output directory `dist`.

Assign each project a stable production domain (for example
`https://host.example.com`, `https://tasks.example.com`,
`https://admin.example.com`). Those stable URLs are the contract between the
apps; deployment tooling must never point the Host at a per-deployment URL.

`vercel.json` in each app root encodes the rewrite, caching, and CORS rules.
The Host keeps the SPA rewrite; the Remotes intentionally have no rewrite, so a
missing chunk returns `404` instead of the Remote's `index.html`. Returning HTML
with a `200` for a missing ES module produces a confusing MIME error and hides
deployment problems.

## Environment variables

Vite inlines `VITE_*` variables at build time. Changing one requires rebuilding
the app that consumes it. `turbo.json` lists `VITE_API_URL`,
`VITE_REMOTE_TASKS_URL`, and `VITE_REMOTE_ADMIN_URL` in `globalEnv`, so a changed
value invalidates cached builds.

| Variable                  | host  | tasks | admin | Purpose                                                                                                                                     |
| ------------------------- | :---: | :---: | :---: | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_REMOTE_TASKS_URL`   |  yes  |       |       | Stable URL of the tasks Remote entry (`https://tasks.example.com/remoteEntry.js`). Embedded in the Host bundle.                             |
| `VITE_REMOTE_ADMIN_URL`   |  yes  |       |       | Stable URL of the admin Remote entry (`https://admin.example.com/remoteEntry.js`). Embedded in the Host bundle.                             |
| `VITE_API_URL`            | yes\* | yes\* | yes\* | Real backend origin including its prefix (the contract advertises `/api/v1`). When unset, the in-browser MSW mock serves the API at `/api`. |
| `VITE_GOOGLE_CLIENT_ID`   | opt.  |       |       | Public Google OAuth client ID for Google sign-in. No client secret is involved.                                                             |
| `VITE_MOCK_LIVE_ACTIVITY` | opt.  |       |       | Mock-mode only. `false` stops the simulated Task activity loop behind `/api/events`. Ignored when `VITE_API_URL` is set.                    |

\* **Real-backend mode requires `VITE_API_URL` on all three builds.** Each app
bundles its own copy of the shared API helper, so a Remote built without the
variable falls back to the relative `/api` default and calls the wrong origin.
Deploying only the Host with `VITE_API_URL` is a common mistake: the Remote
pages then make requests that do not reach the backend.

The Remotes do not consume the Remote entry URL variables; only the Host does.
If a Remote moves to a different URL, rebuild the Host with the new value. If a
Remote is redeployed at the same stable URL, the Host does not need rebuilding
(see [Stable URLs and redeploys](#stable-urls-and-redeploys)).

`VITE_REMOTE_TASKS_URL` and `VITE_REMOTE_ADMIN_URL` are **required for deployed
Host builds**. If either is unset, the Host build falls back to the documented
`http://localhost:5174/remoteEntry.js` / `http://localhost:5175/remoteEntry.js`
defaults and logs a warning naming the missing variable. That fallback exists
for local development and CI builds; a deployed bundle that uses it points at
localhost and cannot load its Remote.

Vercel preview deployments default to the **production** Remote URLs: set the
Preview environment's `VITE_REMOTE_TASKS_URL` and `VITE_REMOTE_ADMIN_URL` to the
same production values as Production. Preview-to-preview composition (a preview
Host loading preview Remotes) is deliberately deferred; see
[Runtime configuration extension](#runtime-configuration-extension).

## Caching and CORS

The stable-named federation files are revalidated on every load; hashed assets
are immutable. Remotes are loaded cross-origin by the Host, so their entry,
manifest, and chunks need CORS.

| App          | Path                                                     | `Cache-Control`                        | CORS                                                                                    |
| ------------ | -------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| host         | `/remoteEntry.js`, `/mf-manifest.json`, `/mf-stats.json` | `no-cache, must-revalidate, max-age=0` | none (same-origin)                                                                      |
| host         | `/assets/*`                                              | `public, max-age=31536000, immutable`  | none                                                                                    |
| host         | `/`, `/index.html`                                       | `no-cache`                             | none                                                                                    |
| tasks, admin | `/remoteEntry.js`, `/mf-manifest.json`, `/mf-stats.json` | `no-cache, must-revalidate, max-age=0` | `Access-Control-Allow-Origin: <Host origin>`, `Access-Control-Allow-Methods: GET, HEAD` |
| tasks, admin | `/assets/*`                                              | `public, max-age=31536000, immutable`  | `Access-Control-Allow-Origin: <Host origin>`, `Access-Control-Allow-Methods: GET, HEAD` |
| tasks, admin | `/`, `/index.html`                                       | `no-cache`                             | none                                                                                    |

The exact values are in `apps/host/vercel.json`, `apps/tasks/vercel.json`, and
`apps/admin/vercel.json`.

### Allowed Host origins

Vercel static headers cannot echo a dynamic `Origin`, and browsers reject a
response with multiple `Access-Control-Allow-Origin` values. Both Remote configs
therefore pin **one** origin: the placeholder `https://host.example.com`. Replace
it with the real Host production origin before the first deployment.

The rules are duplicated in `apps/tasks/vercel.json` and
`apps/admin/vercel.json`; keep them in sync.

To allow a different Host origin (for example a stable preview Host such as
`https://host-preview.example.com`):

1. Decide which single origin that Remote project must serve. Static headers
   cannot branch per request, so switch the pinned value in that project's
   `vercel.json` to the preview origin (or configure a separate Remote preview
   deployment whose config pins the preview origin).
2. Redeploy the Remote so the new header rule takes effect.
3. Never add a second rule for the same path with a different
   `Access-Control-Allow-Origin`: the response would carry two values and
   browsers would reject it.

If several permanent origins must be supported simultaneously, terminate CORS
in a small edge function that echoes the request `Origin` after checking an
allowlist, or serve the Remotes through a CDN that supports dynamic origin
matching. That is an extension, not part of the current static configuration.

`Access-Control-Allow-Origin: *` is **not** used. The federated chunks are
public JavaScript, but `*` allows any origin to embed and execute them in its
own page, removes the allowlist as a defence-in-depth boundary, and silently
masks a misconfigured Host origin instead of failing the cross-origin load. A
pinned origin makes an accidental environment mismatch visible immediately.

### Publish order

Publish hashed assets **before** the entry and manifest:

1. Build the app (`/assets/*` receive new content hashes).
2. Upload/publish the `assets/` directory first.
3. Verify that every asset referenced by `dist/mf-manifest.json` exists at the
   new location.
4. Publish `remoteEntry.js`, `mf-manifest.json`, and `mf-stats.json` last.
5. Move the stable production alias to the new deployment (Vercel does this as
   one atomic promotion).

The entry and manifest are stable names and are revalidated, so once they are
visible clients pick up the new build. Their referenced chunks must already
exist, otherwise a host that loads the new entry immediately requests a 404. On
Vercel, each deployment is immutable and the alias move is the cut-over, so the
practical rule is: deploy, verify the manifest's assets, then promote the alias.

### Verifying before publishing

Run the same gates CI runs before promoting an alias:

```bash
pnpm build
pnpm --filter @workspace/remote-contract verify:manifests
pnpm --filter host verify:real-build
```

`verify:manifests` fails if any built Remote's `mf-manifest.json` does not
expose exactly the modules declared in the Federation contract
([`packages/remote-contract`](../packages/remote-contract/)). `verify:real-build`
builds the Host in both mock and real-backend modes, confirms no MSW chunk ships
in the real-backend build, and checks the shared-singleton contract. After the
deploy, confirm the deployed `mf-manifest.json` references assets that already
exist before moving the alias.

### Stable URLs and redeploys

The Host bundle contains only the Remote entry URL string
(`VITE_REMOTE_TASKS_URL`, `VITE_REMOTE_ADMIN_URL`); it does not contain Remote
code or content hashes. A Remote can therefore be rebuilt and redeployed at its
stable URL without rebuilding the Host. Because `/remoteEntry.js` is
`no-cache, must-revalidate`, the next page load revalidates the entry and
fetches the new chunks. The same applies to the Host's own `remoteEntry.js`.

### Rollback

Rollback is an alias move, not a rebuild:

- Vercel keeps every deployment immutable. In the Remote project, promote the
  previous good deployment, or move the stable domain back with
  `vercel alias set <previous-deployment-url> <stable-domain>`.
- Do the same for the Host if needed.
- Hashed assets from both deployments coexist by hash, so the old entry keeps
  working; the revalidated entry points at the old deployment on the next load.
- No Host rebuild is required to roll a Remote back to a deployment at the same
  stable URL.

If a Remote's stable URL itself must change, the Host does need a rebuild with
the new `VITE_REMOTE_*` value.

## Local composed preview

Build all three apps with the Remote URLs pointing at the local composed ports,
then serve the three `dist` directories together:

```bash
VITE_REMOTE_TASKS_URL=http://localhost:4174/remoteEntry.js \
VITE_REMOTE_ADMIN_URL=http://localhost:4175/remoteEntry.js \
pnpm build

pnpm serve:composed
# Host   http://localhost:4173
# tasks  http://localhost:4174
# admin  http://localhost:4175
```

`pnpm serve:composed` (`scripts/serve-composed.mjs`, dependency-free) applies
the same semantics as the Vercel configs: Host SPA fallback, no SPA fallback on
the Remotes, revalidated entry/manifest files, immutable `/assets/*`, and Host
CORS on the Remote entry, manifest, and assets. It exits with an actionable
error naming the missing build if a `dist/` directory is absent. The allowed
origin defaults to `http://localhost:4173`; set
`COMPOSED_ALLOWED_ORIGINS=http://localhost:4173,https://host-preview.example.com`
to allow more. `pnpm test:scripts` (also run first by `pnpm test`) exercises the
header and fallback rules.

Each app also has `pnpm --filter <app> preview` (`vite preview`) on its preview
port. The Remotes' preview servers allow **only** `http://localhost:4173` as a
cross-origin Host, matching the deployment allowlist. Vite preview cannot vary
`Cache-Control` by path, so use `pnpm serve:composed` when verifying caching
parity.

## Mock mode vs. real backend

- **Mock mode** (`VITE_API_URL` unset): the browser runs an MSW worker that
  intercepts `/api/*`, and auth calls `@workspace/api` in-process. Nothing
  external is needed. This is the default for local preview and e2e.
- **Real backend** (`VITE_API_URL` set): each app calls the backend origin
  directly, so the backend must allow all three app origins via CORS (the
  FastAPI backend's `CORS_ORIGINS` setting). Since a static host cannot run a
  server or a dev proxy in production, CORS is required for real-backend mode.
  Set `VITE_API_URL` for the Host **and both Remotes**, because every bundle
  includes its own API helper.

## Runtime configuration extension

Preview-to-preview composition is deferred. Today the Remote URLs are
build-time constants (`VITE_REMOTE_*`) inlined into the Host bundle:

- A preview Host defaults to the production Remotes.
- Switching a preview Host to preview Remotes requires a rebuild with different
  env values, and the preview Host origin must be added to the Remote CORS
  allowlist as described above.

The extension point is runtime Remote resolution: have the Host bootstrap fetch
a small `/config.json` (or deploy-generated `/config.js`) before loading
federated modules, and override the `tasks`/`admin` entries at runtime (for
example via the Module Federation runtime's `registerRemotes`). That would let
one Host build target preview or production Remotes without rebuilding and make
preview-to-preview composition a configuration change. It is not implemented
here; the build-time variables remain the supported path.

## Google sign-in

Google sign-in has three configurations:

| `VITE_GOOGLE_CLIENT_ID` | `VITE_API_URL` | Behaviour                                                                                                                                                                                                           |
| ----------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| set                     | any            | Google's real button via Google Identity Services. With the real backend, FastAPI verifies the ID token; with the mock, the browser mock decodes it without signature verification (it is not a security boundary). |
| unset                   | unset          | A clearly labelled "Continue with Google (demo)" button signs in as the fixed demo identity `google@example.com`. No Google Cloud project is needed.                                                                |
| unset                   | set            | No Google UI is rendered; a warning is logged in development so a real-backend deployment does not show a control that cannot work.                                                                                 |

To enable real Google sign-in:

1. In the Google Cloud Console, select or create a project and configure the
   OAuth consent screen.
2. Create an **OAuth 2.0 Client ID** of type **Web application**. No client
   secret is needed: the SPA uses the Google Identity Services ID-token flow.
3. Add **Authorized JavaScript origins** for every origin that serves the Host —
   for example `http://localhost:5173` for local development and
   `https://host.example.com` for the deployment. Origins include scheme, host,
   and port, with no path.
4. Set `VITE_GOOGLE_CLIENT_ID` in the Host project's build environment and
   rebuild. Vite inlines the value at build time. Remotes do not need it.
5. Ensure the backend verifies the ID token's signature, its `aud` claim against
   the client ID, `iss`, `exp`, and `email_verified` before it starts a session.

The backend side of this flow — verifying the ID token and exchanging it for
the application's own Access token — is specified in `POST /auth/google` in
[`packages/api/openapi.yaml`](../packages/api/openapi.yaml) and in
[ADR-0025](adr/0025-google-sign-in-gis-id-tokens.md).

The client ID is public and safe to ship in the bundle. Never put the client
secret in the SPA. See
[ADR-0025](adr/0025-google-sign-in-gis-id-tokens.md) for the wider decision.

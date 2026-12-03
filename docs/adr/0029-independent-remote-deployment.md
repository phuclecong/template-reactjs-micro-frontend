# Remotes deploy independently at stable URLs

**Status**: accepted

The Host and each Remote are separate Vercel projects with stable production URLs. The Host resolves Remote entry URLs from per-environment build-time variables (`VITE_REMOTE_TASKS_URL`, `VITE_REMOTE_ADMIN_URL`), so redeploying a Remote never rebuilds or redeploys the Host. Federation entry files and manifests are served `no-cache`/`must-revalidate`, hashed assets are immutable, and CORS allows only Host origins. Rolling a Remote back moves its production alias. A failed or incompatible Remote never blanks the shell: navigation stays, the route renders the existing retryable error boundary, and version mismatches use `strictVersion: false` with an observability event; only a missing Exposed module is a hard failure.

## Considered Options

- **Host pins Remote versions**: rejected — every Remote release would need a Host change, defeating independent deployment.
- **One deployment with path-based Remotes**: rejected — no independent release cadence.
- **Runtime `/mf-config.json` in v1**: deferred — it would enable preview-Host-to-preview-Remote composition and alias-free rollback without a rebuild, at the cost of a boot-time fetch and a new failure mode. Stable URLs plus build-time env cover production; runtime config remains the documented extension point.
- **Bundled fallback page copies in the Host**: rejected — doubles bundles and silently masks deployment failures.

## Consequences

- Preview Host deployments point at production Remotes by default; composing a preview Remote with a preview Host is manual or needs the deferred runtime config.
- Caching and CORS become part of the release contract: a long-cached `remoteEntry.js` serves stale code, and a missing `Access-Control-Allow-Origin` blocks the Remote entirely.
- The Host's performance gate asserts that no Remote entry is fetched at startup; each Remote carries its own bundle budget.
- A Remote's production deploy must publish hashed assets before the manifest/entry, so a client never resolves a manifest for assets that are not yet live.
- Version mismatches are observable rather than fatal. The Host compares the Module Federation global share scope after the first Remote load and emits `federation.version_mismatch` (via `@workspace/observability`) when a shared dependency has more than one registered version. Nothing is fetched at startup, navigation is never blocked, and the existing retryable boundary remains the only hard-failure surface for a missing Exposed module.

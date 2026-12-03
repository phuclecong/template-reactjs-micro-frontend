# Vendor chunks are split by family for cache stability

**Status**: accepted

The initial closure's third-party modules are split into named family chunks (`vendor-react`, `vendor-base-ui`, `vendor-refine`, `vendor-router`, `vendor-i18n`, `vendor-sonner`, `vendor-misc`) with rolldown's `codeSplitting.groups`, restricted to `$initial` modules. The entry chunk becomes app code only. This removes the single 731 kB entry without raising the warning limit, and gives vendor files content hashes that survive app-only releases.

## Context

The entry chunk is 731,557 B raw / 233.20 kB gzip and is almost entirely vendor code; route, overlay, and mock-worker code are already split. Vite warns at 500 kB per chunk.

Splitting vendor code does not reduce cold-start bytes or LCP. The measured `/tasks` LCP is dominated by the request-time MSW chunk and the 150-task seed (ADR-0010's measurement contract). The benefit is structural: an app/vendor boundary with stable cache keys, readable bundle composition, and a build that is warning-free for the right reason.

## Considered Options

- **Raise `chunkSizeWarningLimit`**: removes the warning without changing the underlying single-file boundary. Rejected — it hides the structural signal the warning exists to surface.
- **One `vendor` group with only `maxSize`**: let rolldown choose boundaries automatically. Rejected — boundaries and names re-shuffle whenever a dependency grows, so hashes change for unrelated reasons and the composition is hard to review.
- **One chunk per package**: maximum cache granularity. Rejected — request count and module preload traffic grow, and small packages produce micro-chunks.
- **Leave the entry as-is and pursue byte reductions elsewhere**: defer the Toaster, shell `@base-ui` pieces, and i18n catalogs instead. Rejected for this change — it is a different effort with UX risk, and the vendor boundary is worth having on its own. It remains available as follow-up work.
- **Family groups tagged `$initial` (chosen)**: stable names, stable hashes, route-only vendor code stays deferred.

## Consequences

- The group definitions live in `apps/host/scripts/perf/vendor-groups.mjs` and are consumed by `vite.config.ts`; `scripts/perf/verify-real-build.mjs` asserts the emitted chunk boundaries from a `dist/.vite/chunk-report.json` produced at build time.
- Initial vendor scripts increase from none to seven chunks. Vite module-preloads the entry's static imports, so they download in parallel; the acceptance tolerance is a 2% increase in per-route aggregate JS transfer.
- Vendor chunks are shared by route chunks, so route-specific vendor code must not be hoisted. Every group carries `$initial`, and the gate asserts that `date-fns`, `react-day-picker`, and `@tanstack/react-table` are outside the initial closure.
- Per-route byte budgets are restored and re-ratcheted as part of the change; the `"*": 500,000` drift is corrected to the documented 300,000 B default, so the split's byte delta is not absorbed by a loose ceiling.
- The cache benefit is not observable in the Lighthouse harness, which measures cold contexts by design. It must never be cited as a lab improvement.
- The 500 kB warning limit stays at its default, so a future regression still surfaces.

## Update: Module Federation owns chunking (ticket #12)

**Status**: accepted (amends the family-chunk assertions; does not change the cache goal)

`@module-federation/vite` (1.25.2, ADR-0028) owns code splitting on Vite 8/Rolldown. The plugin installs its own `codeSplitting.groups` at the highest priority; the `VENDOR_CODE_SPLITTING` groups above are still preserved and appended, but shared modules are captured first by the federation groups. As a result the named families are re-expressed, not removed:

- `react`, `react-dom`, `@refinedev/core`, `@refinedev/react-router`, React Router, TanStack Query, `i18next`, and `react-i18next` are emitted as `__loadShare__`/`__prebuild__` chunks (the plugin's singleton machinery). `vendor-react`, `vendor-router`, and `vendor-i18n` no longer exist as separate chunks.
- `vendor-base-ui`, `vendor-refine`, `vendor-sonner`, and `vendor-misc` still exist for the non-shared leaf packages.
- The Host still emits its own same-origin `remoteEntry.js`, `hostInit`, local shared import map, and `mf-entry-bootstrap`; these are Host bootstrap, not Remote entries.

`verify:real-build` no longer asserts the old family chunk names. It verifies the intended sharing instead:

- every Host and built Remote `mf-manifest.json` declares each contract shared dependency (parsed from `SHARED_DEPENDENCIES`) exactly once, as a singleton, at one version across apps;
- a Remote declares no `remotes` of its own;
- the Host chunk graph emits no module id into two chunks (the artifact signature of a duplicate framework instance);
- the entry chunk stays app-only under 150 kB and no chunk exceeds the 500 kB Vite warning limit (measured largest chunk: 288,755 B raw).

Performance budgets are measured from the actual federated build, not estimated from the old graph. The Host route budget measures the Host render path only (initial closure plus the thin `loadRemote` facade for Remote routes); each Remote budget measures the synchronous closure of each Exposed module from `mf-manifest.json`. Ceilings are the measured gzip bytes plus a 2% margin, so no ceiling is loosened merely to absorb the split.

The Module Federation bootstrap adds bytes to the Host initial closure that the old graph did not carry. The measured `/login` route rose from 298,965 B to 403,174 B gzip; this is the real cost of the federation runtime and shared-singleton chunks, recorded here rather than hidden behind a loose default.

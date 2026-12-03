# Decision index

Every ADR in one line. Read the ADR when you need the reasoning, the rejected
alternatives, or the consequences.

| ADR | Decision |
| --- | -------- |
| [0001](../../adr/0001-contract-first-openapi.md) | Author the OpenAPI 3.0 spec first; generate the mock, client types, and the FastAPI handoff from it. |
| [0002](../../adr/0002-refine-as-backbone.md) | Refine owns data, auth, access control, notifications, i18n, and audit; TanStack Table only renders; no duplicate server-state stack. |
| [0003](../../adr/0003-two-layer-auth.md) | API uses bearer tokens; route guards gate navigation; data authorization lives in the API. |
| [0004](../../adr/0004-client-side-i18n.md) | Client-side i18n via i18next, persisted to cookie + localStorage; no locale URL segment. |
| [0005](../../adr/0005-client-side-data-fetching.md) | Pages fetch client-side through Refine hooks; no server-side data model. |
| [0006](../../adr/0006-feature-folders.md) | Each feature is a vertical slice under `pages/<feature>/` with `components/`, `hooks/`, `utils/` as needed. |
| [0007](../../adr/0007-due-date-utc-instant.md) | Task Due date is a UTC instant, displayed in local time; date filters use local-day boundaries. |
| [0008](../../adr/0008-multi-value-table-filters.md) | Multi-value filters are comma-joined in the URL, expanded to `in` arrays; OR within a field, AND across fields. |
| [0009](../../adr/0009-shadcn-vendoring-policy.md) | shadcn `base-nova` output is authoritative; vendored files are not edited; deviations live in Host theme CSS. |
| [0010](../../adr/0010-performance-measured-on-production-builds.md) | Performance is measured on production preview builds, with blocking byte/CLS budgets. |
| [0011](../../adr/0011-pagination-over-virtualization.md) | Tables paginate rather than virtualize. **Superseded by ADR-0020**; the pagination contract still holds. |
| [0012](../../adr/0012-error-containment-render-only.md) | One render-only `ErrorBoundary`; async/event errors stay on the notification path. |
| [0013](../../adr/0013-console-first-observability.md) | Observability is console-first, vendor-neutral, and anonymous; structured logs, web vitals, business events. |
| [0014](../../adr/0014-flat-authenticated-routes.md) | Authenticated pages use flat top-level paths; `/dashboard` is the canonical home. |
| [0015](../../adr/0015-refine-package-hooks-table-template.md) | Refine package hooks (`useTable`) are the table template; shared `useTableShell` adopted with escape hatches preserved. `syncWithLocation` choice superseded by 0016. |
| [0016](../../adr/0016-roles-table-flat-url-params.md) | Tables use flat, encoded URL parameters, not Refine's bracket serializer. |
| [0017](../../adr/0017-vendor-chunk-splitting.md) | Vendor code is split by family for cache stability; later, Module Federation owns sharing/chunking and `verify:real-build` checks the sharing contract. |
| [0018](../../adr/0018-tasks-table-flat-url-adapter.md) | Tasks adopts `useTable` + the shared flat URL adapter; the filter bar is a controlled view of `CrudFilter[]`. |
| [0019](../../adr/0019-shared-bulk-action-lifecycle.md) | One shared bulk lifecycle: guard → mutate → notify → track → clear → invalidate; `useCustomMutation` + `useInvalidate`. The third-consumer gate was waived, not met. |
| [0020](../../adr/0020-tables-fit-viewport-and-virtualize.md) | List screens fit the viewport; the table body is the only scroller and virtualizes its rows. Pagination/URL/selection stay. |
| [0021](../../adr/0021-task-import-through-dedicated-endpoint.md) | Task CSV import uses `POST /tasks/import` with dry-run preview; it does not use Refine's `useImport`. Export stays on `useExport`. |
| [0022](../../adr/0022-papaparse-in-browser-build.md) | The real Papa Parse ships in the browser build because Task export needs it. |
| [0023](../../adr/0023-self-service-profile-updates.md) | Self-service name edits use `PATCH /users/me`; email stays read-only. |
| [0024](../../adr/0024-password-reset-single-use-token.md) | Password reset uses a single-use, 30-minute token; `forgot-password` always returns `202`; the mock shows the demo link only. |
| [0025](../../adr/0025-google-sign-in-gis-id-tokens.md) | Google sign-in exchanges a GIS ID token at `/auth/google`; users are matched on Google subject; never auto-link to a password account. |
| [0026](../../adr/0026-users-hold-many-roles.md) | Users hold a non-empty Role set; access is the union; `admin` is a System Role; tokens carry `roleIds`. |
| [0027](../../adr/0027-sse-live-updates.md) | Dashboard live updates use a custom SSE LiveProvider; events carry ids and trigger invalidation/refetch. |
| [0028](../../adr/0028-route-level-microfrontends-module-federation.md) | Route-level Host + Remotes via Module Federation; Host owns shell/routes/providers; Remotes expose pages; shared singletons are load-bearing. |
| [0029](../../adr/0029-independent-remote-deployment.md) | Remotes deploy independently at stable URLs; build-time env URLs; cache/CORS rules; alias rollback; version mismatches are non-fatal. |

## Reading paths

- **Architecture:** 0002 → 0028 → 0029 → spike doc.
- **Data/API:** 0001 → 0005 → 0007 → 0008 → 0021 → 0027.
- **Tables:** 0015 → 0016 → 0018 → 0019 → 0020.
- **Auth/permissions:** 0003 → 0023 → 0024 → 0025 → 0026.
- **Frontend/Design:** 0004 → 0009 → 0013 → 0017 → 0022.

## Links

- [Course index](../README.md)
- [Full ADR directory](../../adr/)
- [Lesson 0003 — ownership](../0003-host-remote-ownership.md)

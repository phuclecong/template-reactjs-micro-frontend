# Request lifecycle

The end-to-end path for a Remote page, using `/tasks` as the example. Every
feature route follows the same shape.

## 1. Intent

```text
Sidebar link
  └── IntentLink (hover / focus / pointer down)
        └── prefetchRoute("/tasks")
              └── routeLoaders["/tasks"]()   ← same loader the route uses
```

- File: `apps/host/src/components/intent-link.tsx`
- File: `apps/host/src/routes/route-loaders.ts`
- Rendering a link prefetches nothing. Intent only.

## 2. Route render

```text
App.tsx
  └── <Route path="/tasks" element={<LazyRoute … />} />
        └── RetryableLazy
              ├── lazyWithRetry(loader)
              ├── Suspense fallback = <TablePageSkeleton />
              └── ChunkErrorBoundary with retry
```

- File: `apps/host/src/App.tsx`
- Files: `packages/shared-lib/src/components/retryable-lazy.tsx`,
  `packages/shared-lib/src/utils/lazy-with-retry.ts`

## 3. Federation load

```text
import("tasks/TasksPage")
  └── Module Federation runtime
        ├── fetches http://localhost:5174/remoteEntry.js (or VITE_REMOTE_TASKS_URL)
        ├── resolves expose "./TasksPage"
        ├── reuses Host singletons: React, ReactDOM, Router, Refine,
        │  TanStack Query, i18n
        └── executes apps/tasks/src/exposed/tasks-page.tsx
```

- File: `apps/host/vite.config.ts` (`remotes`, `shareStrategy: "loaded-first"`)
- File: `apps/tasks/vite.config.ts` (`defineExposes`)
- File: `apps/tasks/src/exposed/tasks-page.tsx`

The expose imports `@/i18n` and `@/styles/remote.css` so translations and CSS
are in the expose graph and applied before first paint.

## 4. Feature render

```text
TasksPage
  └── TasksView
        ├── useGetIdentity()       → Host auth provider
        └── TasksTable
              └── useTableShell
```

- File: `apps/tasks/src/pages/tasks/index.tsx`
- File: `apps/tasks/src/pages/tasks/components/tasks-table.tsx`

## 5. Data fetch

```text
useTableShell
  └── useTable (@refinedev/react-table)
        └── Refine core
              └── dataProvider (simple-rest)
                    └── httpClient
                          ├── ensureMockWorker()
                          ├── Authorization: Bearer <in-memory token>
                          └── fetch(url)
```

- File: `packages/shared-lib/src/hooks/use-table-shell.ts`
- File: `apps/host/src/providers/data-provider.ts`
- File: `apps/host/src/utils/http-client.ts`
- File: `apps/host/src/utils/mock-worker.ts`

## 6. Backend

### Mock mode (`VITE_API_URL` unset)

```text
fetch("/api/tasks?…")
  └── MSW service worker
        └── dataHandlers
              └── @msw/data collections (seeded, persisted to localStorage)
```

- File: `apps/host/src/utils/msw.ts`
- Files: `packages/api/src/data-handlers.ts`, `collections.ts`, `service.ts`

### Real-backend mode (`VITE_API_URL` set)

```text
fetch("<VITE_API_URL>/tasks?…")
  └── FastAPI / real backend
```

The mock chunk is compiled out of the real build
(`verify:real-build` asserts it). The client code is the same.

## 7. Response to render

```text
JSON rows + x-total-count
  └── Refine cache (TanStack Query)
        └── TanStack Table row model
              └── TableShellView
                    ├── loading / error / empty states
                    ├── virtualized body (ADR-0020)
                    └── pagination
```

- File: `packages/shared-lib/src/components/table-shell-view.tsx`

## 8. State back to the URL

```text
useTableShell effect
  └── buildUrl(filters, sorters, page, pageSize)
        └── navigate({ search }, { replace: true })
```

- File: `packages/shared-lib/src/hooks/url-table-state.ts`

Reloading or sharing the URL restores the same view. Defaults are omitted.

## The same path for other routes

| Route        | Loader specifier          | Expose file                         |
| ------------ | ------------------------- | ----------------------------------- |
| `/dashboard` | `tasks/DashboardPage`     | `apps/tasks/src/exposed/dashboard-page.tsx` |
| `/tasks`     | `tasks/TasksPage`         | `apps/tasks/src/exposed/tasks-page.tsx` |
| `/users`     | `admin/UsersPage`         | `apps/admin/src/exposed/users-page.tsx` |
| `/roles`     | `admin/RolesPage`         | `apps/admin/src/exposed/roles-page.tsx` |
| `/login` etc.| `@/routes/…` (Host code)  | `apps/host/src/routes/`             |

## Boundary props

`/dashboard` is the only Remote page that takes props:

```text
Host useLiveStatus()  →  <DashboardPage liveStatus={"live" | …} />
```

The live transport stays in the Host
(`apps/host/src/providers/live-provider.ts`). The Remote never opens a stream.

## Links

- [Course index](../README.md)
- [Lesson 0002 — trace one page request](../0002-trace-one-page-request.md)
- [Lesson 0004 — Module Federation](../0004-module-federation-in-this-repo.md)

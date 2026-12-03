# 0002 — Trace one page request

**Outcome:** you can follow a click on `/tasks` all the way to the HTTP request,
the mock (or real) backend, and the rendered table — and back out to the URL.
**Time:** ~15 minutes.

This is the single most useful trace in the repo. Almost every feature follows
the same shape.

## The short version

```text
Sidebar IntentLink
  → route-loaders["/tasks"]        literal import("tasks/TasksPage")
  → Module Federation loads the Remote entry + exposed chunk
  → tasks-page.tsx                 imports i18n + remote.css, renders TasksView
  → useGetIdentity                 Refine hook, served by the Host's provider
  → TasksTable
  → useTableShell                  shared wrapper around Refine useTable
  → dataProvider (simpleRest)      Host provider
  → httpClient                     fetch + bearer token + lazy MSW start
  → MSW data handlers              mock backend, or VITE_API_URL real backend
  → JSON + x-total-count
  → TanStack Table renders rows
  → useEffect mirrors table state into the flat URL
```

## Walk the files

### 1. Navigation

The sidebar renders `IntentLink` for `/tasks` in
[`app-sidebar.tsx`](../../apps/host/src/components/app-sidebar.tsx).
[`intent-link.tsx`](../../apps/host/src/components/intent-link.tsx) calls
`prefetchRoute("/tasks")` on hover, keyboard focus, or pointer down — never on
render.

`prefetchRoute` and the actual route share one loader map:
[`route-loaders.ts`](../../apps/host/src/routes/route-loaders.ts).

```ts
"/tasks": () =>
  import("tasks/TasksPage").then((module) => {
    observeFederationVersionMismatches("tasks")
    return { default: module.default }
  }),
```

The specifier must be a **literal**. The Module Federation Vite plugin analyzes
literal dynamic imports at build time; a computed string would not be
rewritten into a federated load.

### 2. Rendering the route

[`App.tsx`](../../apps/host/src/App.tsx) wraps the loader in `LazyRoute`, which
uses `RetryableLazy`. That gives you:

- `React.lazy` + `Suspense` with a page skeleton,
- one retry and one full-page reload for a failed chunk,
- a retry surface inside the shell if the Remote still cannot load.

`routeLoaders` is keyed in `LazyRoute` so switching routes mounts a fresh lazy
component instead of reusing the previous one.

### 3. Crossing the federation boundary

`import("tasks/TasksPage")` is not a normal package import. Module Federation
loads the Remote's `remoteEntry.js`, resolves the `./TasksPage` expose, and
executes the exposed module **inside the Host's page**.

The expose file is
[`apps/tasks/src/exposed/tasks-page.tsx`](../../apps/tasks/src/exposed/tasks-page.tsx).
Two imports at the top are load-bearing:

```ts
import "@/i18n"
import "@/styles/remote.css"
```

Both must be in the expose graph so translations and CSS are applied before the
page's first paint. The federation preload helper associates the stylesheet with
the expose and waits for it.

The expose renders `TasksView`, which asks Refine for the current identity and
then renders `TasksTable`:

- [`apps/tasks/src/pages/tasks/index.tsx`](../../apps/tasks/src/pages/tasks/index.tsx)
- [`apps/tasks/src/pages/tasks/components/tasks-table.tsx`](../../apps/tasks/src/pages/tasks/components/tasks-table.tsx)

### 4. Fetching data

`TasksTable` calls `useTableShell` from
[`packages/shared-lib/src/hooks/use-table-shell.ts`](../../packages/shared-lib/src/hooks/use-table-shell.ts).
That hook composes `useTable` from `@refinedev/react-table` and adds:

- URL seeding and mirroring,
- server pagination handlers,
- page-scoped selection and its reset,
- the `stateKey` used by the fitted table body.

Refine's `useTable` eventually calls the Host's data provider:
[`apps/host/src/providers/data-provider.ts`](../../apps/host/src/providers/data-provider.ts).
It is `simpleRestDataProvider(apiUrl, httpClient)`.

`httpClient` in
[`apps/host/src/utils/http-client.ts`](../../apps/host/src/utils/http-client.ts):

1. calls `ensureMockWorker()` before the first request,
2. attaches the in-memory bearer token,
3. translates the axios-shaped calls Refine expects into `fetch`,
4. throws an `HttpError` with `error.response` on non-2xx.

### 5. The backend

In mock mode (`VITE_API_URL` unset), `ensureMockWorker` dynamically imports the
MSW worker and starts it. MSW intercepts `/api/tasks` and runs the stateful
handlers from `@workspace/api`. Nothing leaves the browser.

In real-backend mode, the same `httpClient` calls the backend at
`VITE_API_URL`; the mock-worker chunk is compiled out. The UI code does not
change.

### 6. Back to the URL

While mounted, `useTableShell` mirrors filters, sorters, page, and page size into
flat query parameters with `createTableUrlAdapter`. Reloading or sharing the URL
restores the same view. Defaults are omitted, so a pristine table has an empty
query string.

## Why this shape matters

- The Host never imports Remote source files — only the federated specifier.
- The Remote never creates a provider; it uses the Host's singletons.
- Data access always goes through Refine hooks, so caching, invalidation, and
  notifications stay consistent.
- URL state is owned by the table shell, so every list behaves the same.

## Primary source

- [Refine: data fetching](https://refine.dev/docs/guides-concepts/data-fetching/)
- Repo: [`docs/adr/0005-client-side-data-fetching.md`](../adr/0005-client-side-data-fetching.md)
  and [`docs/adr/0015`](../adr/0015-refine-package-hooks-table-template.md).

## Next

[0003 — Host, Remote, and shared package ownership](./0003-host-remote-ownership.md)

> If the trace is fuzzy at any step, ask your teacher to expand that step.

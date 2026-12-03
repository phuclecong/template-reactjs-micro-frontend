# 0004 — How Module Federation works in this repo

**Outcome:** you can explain exposes, remotes, shared singletons, lazy loading,
and what crosses the boundary.
**Time:** ~15 minutes.

## The two sides of the configuration

Module Federation has a **producer** (the Remote) and a **consumer** (the Host).

### Producer: a Remote publishes exposes

[`apps/tasks/vite.config.ts`](../../apps/tasks/vite.config.ts):

```ts
federation(
  remoteFederationOptions(
    "tasks",
    defineExposes("tasks", {
      "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
      "./DashboardPage": { import: "./src/exposed/dashboard-page.tsx" },
    })
  )
)
```

`remoteFederationOptions` supplies the stable entry filename
(`remoteEntry.js`), the shared-dependency block, the manifest flag, and
cross-federation HMR. A Remote never declares `remotes` of its own — it is not a
Host.

### Consumer: the Host declares remotes

[`apps/host/vite.config.ts`](../../apps/host/vite.config.ts):

```ts
federation({
  name: "host",
  filename: "remoteEntry.js",
  remotes: {
    tasks: { type: "module", name: "tasks", entry: tasksRemoteEntry, /* … */ },
    admin: { type: "module", name: "admin", entry: adminRemoteEntry, /* … */ },
  },
  shared: SHARED_DEPENDENCIES,
  shareStrategy: "loaded-first",
  dev: { remoteHmr: true },
})
```

`tasksRemoteEntry` comes from `VITE_REMOTE_TASKS_URL`, with a localhost fallback
for development. A production build that leaves the variable unset logs a loud
warning because it would point at localhost.

## Shared dependencies: one runtime instance

`SHARED_DEPENDENCIES` in
[`packages/remote-contract/src/index.ts`](../../packages/remote-contract/src/index.ts)
declares the libraries that must resolve to **one instance** across the Host and
every Remote:

```text
react, react-dom, react-router, react-router-dom,
@refinedev/core, @refinedev/react-router,
@tanstack/react-query, i18next, react-i18next
```

Each is `singleton: true`. This is load-bearing:

- one React, so hooks dispatch correctly,
- one Refine core/router, so hooks find the provider context,
- one QueryClient, so cache and invalidation are shared,
- one i18next, so translation slices land in the same store.

The contract deliberately does **not** share:

- React subpaths (`react/jsx-runtime`, `react-dom/client`) — the Vite plugin
  materializes them from the roots,
- workspace leaf libraries (`@workspace/ui`, `@workspace/shared-lib`, …) — they
  bundle per app. Sharing them would couple releases and add no context.

## Why Remotes stay lazy

Three things combine:

1. **Literal dynamic imports.** `route-loaders.ts` holds
   `import("tasks/TasksPage")`, not a computed string, so the plugin can
   analyze and rewrite it.
2. **`shareStrategy: "loaded-first"`.** The default (`version-first`) preloads
   Remote entries at startup. `loaded-first` does not.
3. **Intent prefetch, not render prefetch.** `IntentLink` warms a route on
   hover, focus, or pointer down. Merely rendering a link does nothing.

Result: a cold load of `/login` or `/dashboard` makes **zero requests** to the
Remote origins. The first navigation to a Remote route triggers the entry,
manifest, exposed chunk, and CSS. The Playwright `loading.spec.ts` and the
`perf:startup` assertion protect this.

## What crosses the boundary

| Thing               | How it crosses                                             |
| ------------------- | ---------------------------------------------------------- |
| The page component  | `import("<remote>/<Module>")` → default export             |
| Props               | The `DashboardPageProps` type; only Dashboard takes one    |
| Providers / context | Shared singletons; the Remote renders inside the Host tree |
| Translations        | The Remote registers slices into the shared i18next        |
| CSS                 | The Remote's `remote.css`, imported by the expose          |
| Live status         | Host's `useLiveStatus()` → `<DashboardPage liveStatus>`    |

The Dashboard is the model for boundary props:
[`App.tsx`](../../apps/host/src/App.tsx) defines `DashboardRoute`, reads
`useLiveStatus()`, and passes the value through `RetryableLazy`. The Remote never
opens a stream.

## Failure behaviour

- **Missing or broken expose** → `RetryableLazy` shows a retry surface inside
  the shell. The shell itself never blanks.
- **Shared dependency version mismatch** → observed after the first Remote load
  by [`federation-version-observer.ts`](../../apps/host/src/utils/federation-version-observer.ts),
  emitted as `federation.version_mismatch`. It never blocks navigation and is
  not fatal (`strictVersion: false`).
- **Remote HMR misbehaves** → set `dev: { remoteHmr: "full-reload" }` in the
  affected Remote's Vite config. See the root README's development workflow.

## Primary source

- [Module Federation documentation](https://module-federation.io/)
- [ADR-0028](../adr/0028-route-level-microfrontends-module-federation.md)
- [`docs/microfrontend-spike.md`](../microfrontend-spike.md) — the evidence that
  this design works.

## Next

[0005 — The Federation contract and its guards](./0005-contract-and-guards.md)

> Ask your teacher to walk through the built `mf-manifest.json` if you want to
> see what the runtime actually reads.

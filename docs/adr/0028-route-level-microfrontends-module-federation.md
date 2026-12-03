# Route-level microfrontends via Module Federation

**Status**: accepted

The application is composed at runtime from a Host and two independently deployed Remotes. `apps/host` owns the app shell, authentication, the route table, and every Refine provider; `apps/tasks` exposes `./DashboardPage` and `./TasksPage`; `apps/admin` exposes `./UsersPage` and `./RolesPage`. Remotes render inside the Host's provider tree, so React, React DOM, React Router, Refine core/router, TanStack Query, and i18next are shared singletons on both sides. Auth, Profile, and Settings pages stay in the Host. The Host ships design tokens and preflight once; each Remote ships only the Tailwind utilities its own sources use. Module Federation is delivered by `@module-federation/vite`, which supports the project's Vite 8/rolldown build.

## Context

Every route, provider, guard, and shell element currently lives in one Vite SPA, and `routeLoaders` is the single source of truth for lazy imports and intent prefetching. Moving features into Remotes buys independent deploys only if the Host remains the authority for identity, navigation, and cross-cutting context; anything else duplicates providers and fractures the shell. Refine v5 creates its own QueryClient and context stack, so a second `@refinedev/core` instance would break hooks in a production-only, load-order-dependent way. There is no official Refine-with-Module-Federation recipe, so the shared-singleton contract is load-bearing and must be proven by a spike before feature code moves.

## Considered Options

- **Vertical-slice Remotes** owning their own router and providers: rejected — duplicates auth, i18n, theme, and Refine context per Remote and puts the shell in each.
- **Remote-contributed route manifests**: rejected — dynamic navigation and access control, weaker typing, and a new startup failure mode, against ADR-0014's flat static routes.
- **One Remote per page**: rejected — more deployments without a new lesson; Profile and Settings are small and auth-coupled.
- **Build-time composition only**: rejected — no independent deployability, which is the point of the split.

## Consequences

- `@workspace/remote-contract` is the compile-time source of truth for Remote names, Exposed modules, and prop shapes; CI builds each Remote and asserts its manifest exposes exactly the declared modules. A missing or renamed module fails CI, not a user's browser.
- Context sharing depends on `singleton: true` for the shared library roots on both Host and every Remote. `@module-federation/vite` 1.25.2 materialises `react/jsx-runtime`, `react/jsx-dev-runtime`, `react/compiler-runtime`, `react-dom/client`, and `react-dom/profiling` from the `react`/`react-dom` roots; a `react-dom/` prefix key would collapse to `react-dom`, so it is deliberately not in the contract. `verify:real-build` asserts the built manifests declare `react/jsx-runtime` and `react-dom/client` as singletons, proving the client entry is shared. A missed singleton is a production-only failure class (duplicate QueryClient, empty context).
- Version mismatches are observed lazily and non-fatally. After the first Remote module load resolves, the Host reads `globalThis.__FEDERATION__.__SHARE__`, compares the registered versions of every `SHARED_DEPENDENCIES` entry, and emits `federation.version_mismatch` through `@workspace/observability`. The check never fetches, never blocks navigation, and never makes a mismatch fatal; only a missing Exposed module is a hard failure (ADR-0029).
- The spike gate recorded in [`docs/microfrontend-spike.md`](../microfrontend-spike.md) was met before feature code moved: context sharing, CSS-before-paint, and the production build were proven, with no Remote request at startup.
- Remote routes stay lazy and intent-prefetchable; no Remote entry is fetched at startup.
- Design tokens and preflight are a Host contract. A Remote cannot add a new token without a Host release, and each Remote's utilities must load before first paint.
- Remote translations are owned by the Remote and registered into the Host's shared i18next instance; the Host never imports Remote translation files.
- The Host ships no fallback copy of a Remote page.
- Module Federation owns chunking on Vite 8: the plugin's `codeSplitting` groups take priority, so shared singletons are emitted as `__loadShare__`/`__prebuild__` chunks and the vendor split is re-expressed (ADR-0017 update). `verify:real-build` checks the sharing contract instead of family chunk names.
- Each application has its own bundle budget measured from its own build artifact. The Host budget measures the Host render path for Remote routes; each Remote budget measures the synchronous closure of each Exposed module from `mf-manifest.json`. The Host startup assertion requires `dist/.vite/mf-preload.json` to list no Remote entries/manifests and `dist/index.html` to contain no Remote origin, so no Remote entry is fetched at startup or while idle.

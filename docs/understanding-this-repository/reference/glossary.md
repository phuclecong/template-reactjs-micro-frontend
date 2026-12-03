# Course glossary

The **canonical domain glossary** is [`GLOSSARY.md`](../../../GLOSSARY.md) at the
repo root. Read it first; it defines Task, Role, Role set, Administrator,
Business event, Live event, Host, Remote, Exposed module, Shared dependency,
Federation contract, and the rest.

This page adds only the architecture terms the course uses, in the same spirit.

## Federation

**Expose graph**:
The set of modules a Remote's exposed entry imports. Translations and the Remote
stylesheet are imported by the expose file so they load before first paint.

**Literal dynamic import**:
`import("tasks/TasksPage")` with a string literal. Required so the Module
Federation plugin can analyze and rewrite the import at build time.

**Remote entry**:
The stable `remoteEntry.js` a Host fetches to discover and load a Remote's
exposed modules. Served `no-cache`/`must-revalidate`.

**Share scope**:
The Module Federation runtime registry of shared dependency providers and
versions. The Host inspects it lazily to detect version mismatches.

**`shareStrategy: "loaded-first"`**:
The Host setting that prevents Remote entries from being preloaded at startup.
With literal dynamic imports, a Remote is requested only on navigation or intent
prefetch.

**Singleton (shared dependency)**:
A library configured to resolve to one runtime instance across Host and Remotes.
React, Refine, React Router, TanStack Query, and i18next must be singletons so
context and state are not duplicated.

**Federated specifier**:
The Host-side import string `"<remote>/<Module>"`, for example
`"tasks/TasksPage"`. It is not a package path.

## Runtime and loading

**Intent prefetch**:
Warming a route on hover, keyboard focus, or pointer down — never on render.
Implemented by `IntentLink` + `useIntentPrefetch`.

**Route loader**:
An entry in `routeLoaders` mapping a path to its dynamic import. The same loader
serves the route and intent prefetch.

**Retryable lazy**:
A `React.lazy` wrapper that retries a failed chunk import once, reloads once per
session if needed, and renders a retry surface inside the shell.

**Mock worker**:
The MSW service worker that intercepts `/api` requests in mock mode. Started
lazily on the first request, never at startup.

**Preflight**:
Tailwind's base reset. The Host owns it; a Remote must not ship a second copy.

**Design token**:
A CSS variable such as `--primary` whose value the Host owns. `theme.css` maps
tokens to Tailwind names; it contains no values.

**Theme contract**:
`packages/ui/src/styles/theme.css`: the token-to-Tailwind mapping every app
imports.

**`remote-utilities` layer**:
The cascade layer a Remote's utilities go into. The Host orders it below its own
`utilities`, so the shell wins equal-specificity conflicts.

## Data and state

**Table shell**:
`useTableShell`: shared glue around Refine `useTable` for URL seed/mirror, server
pagination, and page-scoped selection.

**URL adapter**:
`createTableUrlAdapter`: converts between flat query parameters and Refine's
`CrudFilter[]` / `CrudSort[]` / pagination state.

**Bulk-action lifecycle**:
The shared pipeline guard → mutate → notify (including per-row failures) → track
→ clear selection → invalidate the list.

**Analysis session**:
An anonymous, per-tab identity that groups observability entries. It is not the
authenticated session and is never linked to a User.

**Business event**:
A record that a user completed a domain action, for product analysis — not a
durable audit trail and not a Live event.

## Authorization

**Navigation gate**:
A client-side route guard (`ProtectedRoute`, `RedirectIfAuthed`). It affects UX
only, not data security.

**Access-control provider**:
The Refine provider that answers `useCan({ resource, action })` for UI gating.
The API enforces the same rules independently.

**System Role**:
A seeded Role the application depends on (`admin`, `member`). It cannot be
deleted or deactivated.

**Role set**:
The complete, non-empty collection of Roles a User holds. Access is the union of
their grants; no Role outranks another.

## Links

- [Canonical `GLOSSARY.md`](../../../GLOSSARY.md)
- [Course index](../README.md)
- [Lesson 0003 — ownership](../0003-host-remote-ownership.md)

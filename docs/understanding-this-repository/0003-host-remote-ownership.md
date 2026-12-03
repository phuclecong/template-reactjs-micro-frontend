# 0003 — Host, Remote, and shared package ownership

**Outcome:** given a change, you can say which app or package should own it and
why.
**Time:** ~10 minutes.

## The one rule

> **Cross-cutting concerns belong to the Host. One feature domain belongs to a
> Remote. Code used by more than one app belongs to a shared package.**

Everything else follows from that.

## Ownership at a glance

| Concern                                                  | Owner                         |
| -------------------------------------------------------- | ----------------------------- |
| App shell, sidebar, breadcrumbs                          | `apps/host`                   |
| URL route table and route guards                         | `apps/host`                   |
| Every Refine provider, QueryClient, auth, access control | `apps/host`                   |
| Design tokens, preflight, theme values                   | `apps/host`                   |
| Live SSE transport and live-status store                 | `apps/host`                   |
| Profile and Settings pages                               | `apps/host`                   |
| Dashboard and Tasks features                             | `apps/tasks`                  |
| Users and Roles features                                 | `apps/admin`                  |
| Exposed page, its translations, its utility CSS          | the Remote that owns the page |
| Federation names, exposes, prop shapes, shared deps      | `packages/remote-contract`    |
| Table shell, bulk-action lifecycle, lazy/retry helpers   | `packages/shared-lib`         |
| Presentational primitives and theme contract             | `packages/ui`                 |
| OpenAPI contract, schemas, mock API                      | `packages/api`                |
| Logging, events, web vitals                              | `packages/observability`      |
| Local-day ↔ UTC helpers                                  | `packages/date-utils`         |

The detailed tables are in the root [`README.md`](../../README.md) and the three
app READMEs: [`apps/host`](../../apps/host/README.md),
[`apps/tasks`](../../apps/tasks/README.md), [`apps/admin`](../../apps/admin/README.md).

## What a Remote must not own

A Remote is a feature slice rendered _inside_ the Host. It must not create:

- a router or route table,
- a Refine provider, QueryClient, auth provider, access-control provider,
  notification provider, or theme provider,
- an App shell, sidebar, or cross-feature layout,
- an i18next instance (`i18n.init` is Host-only),
- design-token values or preflight,
- a live transport.

If a Remote needs one of those, the change belongs in the Host or should be
passed across the boundary (the Dashboard's `liveStatus` prop is the example).

## The dependency arrows

```text
apps/host ─┐
apps/tasks ├──▶ packages/*   (workspace packages)
apps/admin ┘

packages/*  ✗──▶ apps/*      (never)
apps/host   ✗──▶ apps/tasks/src/*, apps/admin/src/*  (never)
Remote A    ✗──▶ Remote B source                    (never)
```

The Host reaches a Remote only through the federated specifier
`"tasks/TasksPage"` or `"admin/UsersPage"`, typed by the Federation contract.
A Remote reaches shared code through `@workspace/*` packages.

## Where would this change go?

| Change                             | Owner                                                      |
| ---------------------------------- | ---------------------------------------------------------- |
| Add a new field to the Tasks table | `apps/tasks` (and `packages/api` if the API shape changes) |
| Add a new page under `/reports`    | new Remote or an existing one; Host adds the route         |
| Change the login form              | `apps/host/src/pages/auth`                                 |
| Change the sidebar order           | `apps/host/src/components/app-sidebar.tsx`                 |
| Add a Button variant               | `packages/ui`                                              |
| Add a shared table filter behavior | `packages/shared-lib`                                      |
| Add an API endpoint                | `packages/api` first, then the consuming Remote            |
| Change a design token value        | `apps/host/src/styles` (the Host owns values)              |
| Add a Tasks translation string     | `apps/tasks/src/i18n/{en,vi}.ts`                           |
| Add a new Exposed page             | contract + Remote + Host route + guards                    |

## Why the boundary is strict

Two independent deploys only stay independent if the Host remains the authority
for identity, navigation, and context. If a Remote created its own QueryClient
or i18n instance, hooks would read empty context or duplicate cache state — and
the failure often appears only in production because of load order. The
architecture decision is recorded in
[ADR-0028](../adr/0028-route-level-microfrontends-module-federation.md); the
spike evidence is in
[`microfrontend-spike.md`](../microfrontend-spike.md).

## Primary source

- [`README.md` — topology and ownership](../../README.md)
- [ADR-0028 — route-level microfrontends](../adr/0028-route-level-microfrontends-module-federation.md)
- Official: [Module Federation concepts](https://module-federation.io/guide/start/quick-start.html)

## Next

[0004 — How Module Federation works in this repo](./0004-module-federation-in-this-repo.md)

> Ask your teacher for a boundary call you are unsure about; that is the skill
> this lesson is building.

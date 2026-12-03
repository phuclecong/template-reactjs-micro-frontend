# 0008 — Tables, URL state, and bulk actions

**Outcome:** you can read a feature table, follow its URL state, and explain the
shared bulk-action lifecycle.
**Time:** ~15 minutes.

## The stack

```text
Feature table (Tasks / Users / Roles)
  └── useTableShell            @workspace/shared-lib
        └── useTable            @refinedev/react-table
              ├── Refine core   data fetching, filters, sorters, pagination
              └── TanStack Table headless rendering, selection, virtualization
```

`useTableShell` exists because no single Refine hook owns this combination. It
composes `useTable` and adds only the missing glue; it returns `refineCore` and
`reactTable` unchanged, so no Refine option is hidden. This is the "custom hook
justified under AGENTS.md" case documented in
[ADR-0015's amendment](../adr/0015-refine-package-hooks-table-template.md).

## What the shell owns

[`use-table-shell.ts`](../../packages/shared-lib/src/hooks/use-table-shell.ts):

- **URL seed.** Parses the query string into initial filters, sorters, page, and
  page size.
- **URL mirror.** Writes table state back with `replace` navigation, skipping
  no-op writes.
- **Server pagination.** `goToPage`, `changePageSize`, `changeFilters` update
  both Refine and TanStack layers.
- **Page-scoped selection.** `selectedRows` are rows on the current page; every
  handler that can change the visible rows clears selection first.
- **`stateKey`.** A signature of page, page size, filters, and sort. The table
  body resets scroll on exactly those transitions, never on selection.

The feature keeps its columns, headers, filter bar, bulk bar, overlays, widths,
and access gating. Feature examples:

- [`tasks-table.tsx`](../../apps/tasks/src/pages/tasks/components/tasks-table.tsx)
- [`roles-table.tsx`](../../apps/admin/src/pages/roles/components/roles-table.tsx)

## URL state is the contract

The URL is flat and encoded, not Refine's bracket syntax. Example Tasks keys:
`q`, `status`, `priority`, `assignee`, `dueFrom`, `dueTo`, `sort`, `order`,
`page`, `pageSize`.

The two-way adapter lives in
[`url-table-state.ts`](../../packages/shared-lib/src/hooks/url-table-state.ts).
Each feature declares descriptors in its `utils/url-state.ts` — see
[`tasks/url-state.ts`](../../apps/tasks/src/pages/tasks/utils/url-state.ts).

Rules:

- **Defaults are omitted.** A pristine table has no query string.
- **Values are percent-encoded**, so reserved characters round-trip.
- **Unknown values fall back.** An unknown `sort`, `order`, `page`, or
  `pageSize` uses the default; invalid enum or date values are dropped.
- **Date ranges are local days in the URL**, converted to inclusive UTC instants
  for the API. This is what makes "due today" mean the user's today.
- **Multi-value filters** are one comma-joined URL param, expanded to an `in`
  filter for the API (`status=todo,done` → repeated params). Values are OR'd
  within a field, AND'd across fields.

## Bulk actions

The shared lifecycle is
[`use-bulk-actions.ts`](../../packages/shared-lib/src/hooks/use-bulk-actions.ts).
It runs the same pipeline for every bulk write:

```text
guard (selection is already gated by the feature)
  → one request
  → notify (including per-row failures)
  → track the Business event
  → clear the selection
  → invalidate the list
```

Why not `useUpdateMany` / `useDeleteMany`? The `simple-rest` data provider omits
those methods, so the hooks cannot issue the bulk requests. The lifecycle
composes two hooks that do work:

- `useCustomMutation` issues `PATCH /tasks/bulk`, `PATCH /roles/bulk`, or
  `POST /roles/bulk-delete`,
- `useInvalidate` refreshes the list, which `useCustomMutation` deliberately
  does not do itself.

Selection gating stays in the feature, because the rule differs: Roles uses a
permission, Tasks uses `canModifyTask` (administrator or assignee). The bulk hook
only ever receives rows the user may act on.

## Where to make changes

| Change                                | File                                                      |
| ------------------------------------- | --------------------------------------------------------- |
| Add/reorder columns                   | the feature's `components/*-table.tsx`                    |
| Add a filter                          | feature `utils/url-state.ts` + filter bar                 |
| Change URL key or defaults            | feature `utils/url-state.ts`                              |
| Change shared URL/filter rules        | `packages/shared-lib/src/hooks/url-table-state.ts`        |
| Change table loading/error/empty view | `packages/shared-lib/src/components/table-shell-view.tsx` |
| Change bulk write semantics           | `packages/shared-lib/src/hooks/use-bulk-actions.ts`       |

## Primary source

- [TanStack Table introduction](https://tanstack.com/table/latest/docs/introduction)
- [Refine `@refinedev/react-table`](https://refine.dev/docs/packages/react-table/)
- ADRs [0015](../adr/0015-refine-package-hooks-table-template.md),
  [0016](../adr/0016-roles-table-flat-url-params.md),
  [0019](../adr/0019-shared-bulk-action-lifecycle.md),
  [0020](../adr/0020-tables-fit-viewport-and-virtualize.md)

## Next

[0009 — i18n and CSS across the federation boundary](./0009-i18n-and-css-across-boundaries.md)

> Ask your teacher to open a table URL with filters and walk the parse/build
> direction; it is easier to see than to describe.

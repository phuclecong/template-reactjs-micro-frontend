# 0012 — Change recipes

**Outcome:** you can make the common changes by copying the existing pattern,
and you know what "done" means before you push.
**Time:** ~15 minutes.

## Before you edit anything

1. **Decide the owner.** Cross-cutting → Host; one feature → its Remote; used by
   more than one app → `packages/*`. See
   [lesson 0003](./0003-host-remote-ownership.md).
2. **Find the existing pattern.** Every feature in this repo has a twin:
   Tasks ↔ Roles for tables, both Remotes for exposes, both Vite configs for
   federation.
3. **Use Refine hooks first.** Per [`AGENTS.md`](../../AGENTS.md), search the
   installed `@refinedev/core` hook barrel before writing a custom hook. A
   custom hook needs a written reason that no Refine hook fits.
4. **Check the contract.** If the change crosses the Host/Remote boundary,
   read [lesson 0005](./0005-contract-and-guards.md) first.

## Recipe A — change a feature inside a Remote

Example: add a column to the Tasks table.

1. Edit the feature under `apps/tasks/src/pages/tasks/` (columns live in
   `components/tasks-table.tsx`).
2. Add any strings to `apps/tasks/src/i18n/{en,vi}.ts`.
3. Add/update the Remote's own test under `apps/tasks/test/`.
4. Run `pnpm --filter tasks test` and `pnpm typecheck`.

No contract change is needed: the Exposed module's name and props did not
change.

## Recipe B — add a page to an existing Remote

Example: a `ReportsPage` in `apps/admin`.

1. **Contract** (`packages/remote-contract/src/index.ts`):
   add `"./ReportsPage"` to `REMOTE_CONTRACT.admin` and a prop type
   (`Record<string, never>` if none).
2. **Ambient types** (`packages/remote-contract/src/ambient.d.ts`):
   declare `module "admin/ReportsPage"`.
3. **Remote** (`apps/admin/vite.config.ts`):
   add the expose to `defineExposes("admin", { … })`.
4. **Expose file** (`apps/admin/src/exposed/reports-page.tsx`):
   import `@/i18n` and `@/styles/remote.css`, render the feature view.
5. **Host route loader** (`apps/host/src/routes/route-loaders.ts`):
   add a literal `import("admin/ReportsPage")`.
6. **Host route** (`apps/host/src/App.tsx`):
   add a protected `LazyRoute` under `AppShellLayout`.
7. **Host navigation** (`apps/host/src/components/app-sidebar.tsx`):
   add an `IntentLink` so intent prefetch warms it.
8. **Tests**: add the Host Vitest stub alias for the new specifier.
9. Run `pnpm typecheck`, `pnpm build`,
   `pnpm --filter @workspace/remote-contract verify:manifests`.

## Recipe C — add a whole new Remote

Follow [`docs/adding-a-remote.md`](../adding-a-remote.md). It is the complete
checklist. The short shape:

1. Declare the Remote + exposes + props + ambient types in the contract.
2. Scaffold `apps/<name>` from an existing Remote (ports, Vite config,
   tsconfig, vitest, perf budget).
3. Add it to the Host's `remotes` map and `globalEnv`.
4. Add Host route loader, route, and sidebar link.
5. Create the expose file, i18n slices, and `remote.css`.
6. Add tests; add the Playwright `webServer` entry; update `REMOTE_CSS_SOURCES`.
7. Run the manifest guard and `verify:real-build`.
8. Add the Vercel project and the Host env var.

`serve-composed.mjs` discovers the new app automatically; do not edit it.

## Recipe D — add or change an API endpoint

1. Edit `packages/api/openapi.yaml` first.
2. `pnpm --filter @workspace/api generate:types`.
3. Add business logic in `packages/api/src/service.ts`.
4. Add the stateful handler in `packages/api/src/data-handlers.ts`.
5. Update Zod schemas in `packages/api/src/schemas.ts` / `collections.ts`.
6. Add a smoke test under `packages/api/test/`.
7. Consume it through a Refine hook in the feature.

## Recipe E — add a shared component or helper

1. Put it in the package that owns the concern — `@workspace/ui` for
   presentational primitives, `@workspace/shared-lib` for app infrastructure.
2. Export it through the package's `exports` map; do not deep-import files.
3. Add a unit test (and a Storybook story for a UI primitive).
4. If a Remote will render it, confirm the Remote's `remote.css` `@source`
   globs already include that package (they do for `ui`, `shared-lib`,
   `date-utils`, and `api`).

## Recipe F — add a translation or a style

| Change                    | File                                          |
| ------------------------- | --------------------------------------------- |
| Tasks/Dashboard string    | `apps/tasks/src/i18n/{en,vi}.ts`              |
| Users/Roles string        | `apps/admin/src/i18n/{en,vi}.ts`              |
| Host string               | `apps/host/src/utils/translations/{en,vi}.ts` |
| Token-to-Tailwind mapping | `packages/ui/src/styles/theme.css`            |
| Token value               | the Host's `styles/` (Host release)           |
| Remote-only utility CSS   | the Remote's `src/styles/remote.css`          |

Strings always go in **both** `en` and `vi`; `vi` is typed against `en`.

## Recipe G — change a permission

1. Domain rule: `packages/api/src/policy.ts`.
2. UI gate: `apps/host/src/providers/access-control-provider.ts` and/or a
   feature-local predicate such as `canModifyTask`.
3. API enforcement: the matching handler or real backend. The UI gate alone is
   not security.

## Definition of done

- [ ] The change is in the owner that matches [lesson 0003](./0003-host-remote-ownership.md).
- [ ] `pnpm lint` and `pnpm typecheck` pass.
- [ ] Relevant workspace tests pass; user-visible behavior has an e2e or unit
      test.
- [ ] Boundary changes also pass `pnpm build` +
      `pnpm --filter @workspace/remote-contract verify:manifests`.
- [ ] Config/shared-dependency changes pass `pnpm --filter host verify:real-build`.
- [ ] Bundle-affecting changes pass `pnpm perf`.
- [ ] Docs/ADRs are updated when behavior or a boundary rule changed.

## Do not

- Do not import Remote source from the Host, or Host source from a Remote.
- Do not create a provider, QueryClient, router, or i18n `init` in a Remote.
- Do not ship token values or preflight in a Remote.
- Do not add a second shared dependency without updating
  `SHARED_DEPENDENCIES` and the verification contract.
- Do not hand-edit `packages/api/src/generated/api.d.ts`; regenerate it.
- Do not commit or push on your own in this workspace; leave changes for review.

## Primary source

- [`docs/adding-a-remote.md`](../adding-a-remote.md)
- [`AGENTS.md`](../../AGENTS.md)
- [ADR-0028](../adr/0028-route-level-microfrontends-module-federation.md)

## Where to go next

Return to the [course index](./README.md), or ask your teacher for a guided
change against a real ticket. The best next step is a small, reversible edit in
a Remote that you can run, test, and explain end to end.

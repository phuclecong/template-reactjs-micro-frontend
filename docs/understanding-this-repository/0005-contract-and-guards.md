# 0005 — The Federation contract and its guards

**Outcome:** you can read `@workspace/remote-contract`, explain what each guard
protects, and change an Exposed module without leaving the Host importing a
stale name.
**Time:** ~15 minutes.

## One package, four jobs

[`packages/remote-contract/src/index.ts`](../../packages/remote-contract/src/index.ts)
is the compile-time source of truth for:

1. **Remote names** — `REMOTE_NAMES = ["tasks", "admin"]`.
2. **Exposed modules** — `REMOTE_CONTRACT` maps each Remote to its expose keys.
3. **Prop shapes** — e.g. `DashboardPageProps = { liveStatus: LiveStatus }`.
4. **Shared dependencies** — `SHARED_DEPENDENCIES`, consumed by every Vite
   config.

It also exports the two helpers that keep the configs aligned:

```ts
defineExposes("tasks", { "./TasksPage": { import: "..." } })
remoteFederationOptions("tasks", exposes)
```

`defineExposes` is typed against `REMOTE_CONTRACT`. A missing, extra, or renamed
expose is a TypeScript error before anything is built.

## The four guards

The contract is enforced at different times, because each failure mode needs a
different check.

### 1. Typecheck: the Remote's exposes match the contract

A Remote's `vite.config.ts` calls `defineExposes`. The literal's keys must equal
the contract's keys. This catches a renamed expose in the producer.

### 2. Ambient types: the Host's imports match the contract

`dts: false` means Module Federation does not generate types. Instead,
[`packages/remote-contract/src/ambient.d.ts`](../../packages/remote-contract/src/ambient.d.ts)
declares each module the Host imports:

```ts
declare module "tasks/TasksPage" {
  const TasksPage: import("react").ComponentType<
    import("@workspace/remote-contract").TasksPageProps
  >
  export default TasksPage
}
```

The Host pulls these in with
[`apps/host/src/types/remotes.d.ts`](../../apps/host/src/types/remotes.d.ts).
This catches a prop-shape or module-name mismatch in the consumer.

### 3. Manifest guard: the built artifact matches the contract

After `pnpm build`, `verify:manifests` reads each Remote's
`dist/mf-manifest.json` and compares its `exposes` paths with
`REMOTE_CONTRACT`. Missing and unexpected modules both fail.

```bash
pnpm build
pnpm --filter @workspace/remote-contract verify:manifests
```

This catches a build that emits something different from the typed config — for
example a plugin or config drift that typecheck alone cannot see.

### 4. Route specifier guard: the Host's literal imports match the contract

A rename in `REMOTE_CONTRACT` and `defineExposes` still typechecks, but it does
not move the Host's literal string. `assertRouteSpecifiers` scans
`apps/host/src/routes/route-loaders.ts` and requires exactly one
`"<remote>/<Module>"` import per contract entry.

This is the guard that stops a user from seeing a missing module.

CI runs both guard commands after `pnpm build`; see
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). The package's
`verify:manifests` script runs the manifest and route-specifier tests.

## What else verifies the contract

`pnpm --filter host verify:real-build` builds the Host in mock and real-backend
modes and asserts the sharing contract from the built manifests:

- every shared dependency is declared once per app, as a singleton, at one
  version,
- a Remote declares no `remotes` of its own,
- `react/jsx-runtime` and `react-dom/client` are shared,
- the real-backend build contains no MSW chunk or preload,
- the entry chunk stays app-only and no chunk exceeds the warning limit.

## Changing an Exposed module

Use this checklist; it is the one from
[`docs/adding-a-remote.md`](../adding-a-remote.md), reduced to a rename or move.

1. Update `REMOTE_CONTRACT` (and the prop type if its shape changes).
2. Update `ambient.d.ts` for the Host's import.
3. Update the Remote's `defineExposes` call.
4. Update the Host's `route-loaders.ts` literal import.
5. Update the Host's route in `App.tsx` if the path or props change.
6. Run `pnpm typecheck`.
7. Run `pnpm build` and `pnpm --filter @workspace/remote-contract verify:manifests`.

If you only change the page implementation, none of this is needed — the
contract names the boundary, not the code inside it.

## Primary source

- [`packages/remote-contract/src/index.ts`](../../packages/remote-contract/src/index.ts)
- [`manifest.ts`](../../packages/remote-contract/src/manifest.ts) and
  [`route-specifiers.ts`](../../packages/remote-contract/src/route-specifiers.ts)
- [ADR-0028](../adr/0028-route-level-microfrontends-module-federation.md)

## Next

[0006 — The OpenAPI-first data layer](./0006-openapi-first-data-layer.md)

> Ask your teacher if a contract error message is unclear; the guards are
> intentionally specific.

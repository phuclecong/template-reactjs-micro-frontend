# 0006 — The OpenAPI-first data layer

**Outcome:** you can follow a request into the mock backend, explain how the
same code talks to a real backend, and add an endpoint in the right order.
**Time:** ~15 minutes.

## The source of truth is a spec

[`packages/api/openapi.yaml`](../../packages/api/openapi.yaml) is the API
contract. It is written **before** the backend exists. From it the package
produces:

| Artifact              | File / module                        | Purpose                                    |
| --------------------- | ------------------------------------ | ------------------------------------------ |
| Generated TS types    | `src/generated/api.d.ts`             | Client types; never hand-edited            |
| Spec-derived handlers | `fromOpenApi(spec)` in `handlers.ts` | Fallback MSW handlers for every operation  |
| Stateful handlers     | `src/data-handlers.ts`               | Reads/writes the in-memory collections     |
| Business logic        | `src/service.ts`                     | Framework-free auth/domain logic           |
| Record schemas        | `src/schemas.ts`                     | Zod schemas shared by API and app          |
| Collections + seeds   | `src/collections.ts`                 | `@msw/data` collections, persisted locally |
| Policy                | `src/policy.ts`                      | Browser-safe System Role predicates        |

The handoff to FastAPI is the same `openapi.yaml`; the mock exists so the front
end is fully functional today without pretending to be the backend.

## Two modes, one client

The app decides at build time, based on `VITE_API_URL`:

```text
VITE_API_URL unset  → apiUrl = "/api" → MSW worker intercepts
VITE_API_URL set    → apiUrl = backend origin → real HTTP
```

`apiUrl` resolves in
[`packages/shared-lib/src/utils/api-url.ts`](../../packages/shared-lib/src/utils/api-url.ts).
`httpClient` is identical in both modes; only the destination changes.

### Mock mode

1. A Refine hook calls the data provider.
2. `httpClient` calls `ensureMockWorker()`.
3. [`mock-worker.ts`](../../apps/host/src/utils/mock-worker.ts) dynamically
   imports the worker module, so MSW is not in the startup path.
4. [`msw.ts`](../../apps/host/src/utils/msw.ts) seeds the store on first run and
   starts the worker.
5. `dataHandlers` handles the request against `@msw/data` collections.

The worker is started only when the first `/api` request happens — login paints
and accepts input before any mock code exists.

### Real-backend mode

The `VITE_API_URL` branch is a compile-time `import.meta.env` read in
`mock-worker.ts`, so Vite drops the MSW chunk from the real build.
`verify:real-build` asserts this.

Remember: each app bundles its own copy of the API helper. In real-backend mode,
`VITE_API_URL` must be set for the Host **and both Remotes**.

## The layers inside `@workspace/api`

```text
openapi.yaml
   ├── generated/api.d.ts           (types only)
   └── handlers.ts                  (fromOpenApi fallback)
data-handlers.ts ──▶ service.ts ──▶ collections.ts
        │                  │              │
        └── HTTP shape     └── logic      └── @msw/data + Zod
```

Rules that keep the mock and the future backend aligned:

- `service.ts` is framework-free: no MSW, no `Request`/`Response`, no top-level
  `await`. It runs in the browser and Node.
- `data-handlers.ts` is browser-safe: no `node:fs`, no `fromOpenApi`, no
  top-level `await`.
- `handlers.ts` composes data handlers first, then spec handlers as a fallback,
  so the mock is stateful.
- Record schemas live in `collections.ts`; request/response schemas in
  `schemas.ts`.
- Only the package's `exports` map is public API; do not deep-import files.

## Adding an endpoint

1. Edit `openapi.yaml` first.
2. Regenerate types:
   `pnpm --filter @workspace/api generate:types`.
3. Add or update the business logic in `service.ts`.
4. Add the stateful handler in `data-handlers.ts`; let the spec fallback cover
   only what is not stateful.
5. Update Zod schemas if the request/response shape changed.
6. Add or update a smoke test in `packages/api/test/`.
7. Consume it from a feature through a Refine hook (`useList`, `useCustomMutation`,
   …), not a hand-rolled fetch, unless no Refine hook fits.

## Primary source

- [`packages/api/README.md`](../../packages/api/README.md)
- [OpenAPI 3.0.3 specification](https://spec.openapis.org/oas/v3.0.3.html)
- [MSW documentation](https://mswjs.io/docs/)
- [ADR-0001 — contract-first OpenAPI](../adr/0001-contract-first-openapi.md)

## Next

[0007 — Authentication and Role authorization](./0007-auth-and-role-authorization.md)

> Ask your teacher to show you the actual network request and response for a
> table page; seeing it once makes the layering concrete.

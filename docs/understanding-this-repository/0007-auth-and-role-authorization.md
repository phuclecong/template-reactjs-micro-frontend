# 0007 — Authentication and Role authorization

**Outcome:** you can explain the two layers of auth, how a session is held, and
where a permission is actually enforced.
**Time:** ~15 minutes.

## Two different jobs

The repo uses **two layers**, deliberately:

| Layer              | Question it answers                   | Where it lives              |
| ------------------ | ------------------------------------- | --------------------------- |
| Navigation gating  | May this visitor open this route?     | Host route guards           |
| Data authorization | May this caller perform this request? | API handlers / real backend |

The first is UX. The second is security. Do not confuse them.

> Client-side gates hide or redirect. They are not the authorization boundary.
> Every sensitive write is enforced again by the API.

This is recorded in
[ADR-0003](../adr/0003-two-layer-auth.md).

## The session

[`auth-provider.ts`](../../apps/host/src/providers/auth-provider.ts) implements
Refine's `AuthProvider`:

- `login`, `register`, `forgotPassword`, `updatePassword`, `logout` call the
  auth transport ([`auth-client.ts`](../../apps/host/src/utils/auth-client.ts)).
- On success it keeps the access token and the session User **in memory** and
  mirrors them to `sessionStorage` (`auth.session`).
- `sessionStorage`, not `localStorage`: the session survives a reload but ends
  when the tab closes.
- There is no httpOnly cookie because a static SPA has no server runtime.
- `check()` answers `useIsAuthenticated`.
- `getIdentity()` returns the in-memory User.
- `getPermissions()` returns the Role id array — Refine's documented convention.

A persisted session is validated before use. A session written before Role sets
existed (a scalar `roleId`) is rejected rather than coerced, so authorization is
never derived from stale claims.

## The navigation guards

[`protected-route.tsx`](../../apps/host/src/routes/protected-route.tsx):

- `ProtectedRoute` renders the shell skeleton while the check runs, then either
  `<Outlet />` or `<Navigate to="/login" replace />`.
- `RedirectIfAuthed` does the inverse for the auth pages.

`AppShellLayout` then fetches the identity and renders the shell around the
nested route.

## The access-control provider

[`access-control-provider.ts`](../../apps/host/src/providers/access-control-provider.ts)
implements Refine's `AccessControlProvider`. Features call `useCan({ resource,
action })` to decide whether to render a control.

The rule is simple:

- Holding the `admin` System Role → can do everything.
- Everyone else:
  - `users` / `roles`: may `list`, cannot write,
  - `tasks` + `import`: denied,
  - otherwise: allowed (the API still enforces ownership).

This provider gates whole actions per resource. It does **not** re-implement
row-level ownership. For Tasks, `canModifyTask` in
[`use-task-rows.ts`](../../apps/tasks/src/pages/tasks/hooks/use-task-rows.ts)
decides whether a row is editable/selectable: an Administrator may modify any
Task; a member only the Tasks assigned to them. The API enforces the same rule.

## Roles are a set, and they are additive

The domain rule (see [`GLOSSARY.md`](../../GLOSSARY.md)):

- A **User** holds a non-empty **Role set**.
- A **Role** is a named grouping of access; many Users can hold it.
- Access is the **union** of every held Role's grants. No Role outranks another.
- An **Administrator** is simply a User who holds the `admin` System Role among
  any others.
- A **System Role** (`admin`, `member`) cannot be deleted or deactivated.
- An inactive Role grants nothing but stays in the set, so reactivation restores
  access without reassignment.

The shared predicates live in
[`packages/api/src/policy.ts`](../../packages/api/src/policy.ts) and are
browser-safe, so the client and the mock API use the same rule.

## The auth flows, briefly

- **Password login** → `POST /auth/login` → access token + refresh token + User.
- **Google sign-in** → Google Identity Services returns an **ID token**; the SPA
  exchanges it at `POST /auth/google` for the application's own **Access token**.
  Returning Users are matched on the Google subject, never on email alone. The
  mock trusts a decoded token; a real backend must verify signature, `aud`,
  `iss`, `exp`, and `email_verified`.
- **Password reset** → `POST /auth/forgot-password` always returns `202` (it
  never reveals whether an account exists); `POST /auth/reset-password` consumes
  a single-use, expiring token delivered through the mock store for the demo.

## Where to change what

| Change                        | File                                                 |
| ----------------------------- | ---------------------------------------------------- |
| Login/register/reset behavior | `apps/host/src/providers/auth-provider.ts`           |
| HTTP auth calls               | `apps/host/src/utils/auth-client.ts`                 |
| Route access                  | `apps/host/src/routes/protected-route.tsx`           |
| UI permission rules           | `apps/host/src/providers/access-control-provider.ts` |
| Domain Role rules             | `packages/api/src/policy.ts`                         |
| API enforcement               | `packages/api/src/data-handlers.ts` / backend        |

## Primary source

- [Refine: auth provider](https://refine.dev/docs/guides-concepts/authentication/)
- [ADR-0003](../adr/0003-two-layer-auth.md) and
  [ADR-0026](../adr/0026-users-hold-many-roles.md)

## Next

[0008 — Tables, URL state, and bulk actions](./0008-tables-url-state-bulk.md)

> Ask your teacher to trace one `useCan` call and the matching endpoint check
> side by side.

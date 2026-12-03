/**
 * Host unit-test stand-in for the admin Remote's `./UsersPage` expose.
 *
 * Host Vitest cannot resolve the federation virtual module (`admin/UsersPage`),
 * so `vitest.config.ts` aliases that specifier here. It renders a stable
 * marker; the real page is exercised by the Remote's own suite and the
 * composed e2e.
 */
export default function UsersPageStub() {
  return <div data-testid="users-page-stub">Users</div>
}

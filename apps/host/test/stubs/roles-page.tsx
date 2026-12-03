/**
 * Host unit-test stand-in for the admin Remote's `./RolesPage` expose.
 *
 * Host Vitest cannot resolve the federation virtual module (`admin/RolesPage`),
 * so `vitest.config.ts` aliases that specifier here. It renders a stable
 * marker; the real page is exercised by the Remote's own suite and the
 * composed e2e.
 */
export default function RolesPageStub() {
  return <div data-testid="roles-page-stub">Roles</div>
}

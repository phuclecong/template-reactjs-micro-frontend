/**
 * Test-only stand-in for the federation-exposed `tasks/HarnessPage`.
 *
 * Unit tests run under plain Vitest, without `@module-federation/vite`, so the
 * virtual module `tasks/HarnessPage` does not exist. The alias in
 * `vitest.config.ts` points the dynamic import at this component. The real
 * module is exercised by the spike's browser verification; ticket #7 replaces
 * the path with the real Tasks pages.
 */
export default function HarnessPageStub() {
  return null
}

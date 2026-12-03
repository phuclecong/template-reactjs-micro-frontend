/**
 * Host unit-test stand-in for the tasks Remote's `./TasksPage` expose.
 *
 * Host Vitest cannot resolve the federation virtual module (`tasks/TasksPage`),
 * so `vitest.config.ts` aliases that specifier here. It renders a stable marker;
 * the real page is exercised by the Remote's own suite and the composed e2e.
 */
export default function TasksPageStub() {
  return <div data-testid="tasks-page-stub">Tasks</div>
}

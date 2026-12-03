/**
 * Host unit-test stand-in for the tasks Remote's `./DashboardPage` expose.
 *
 * Host Vitest cannot resolve the federation virtual module
 * (`tasks/DashboardPage`), so `vitest.config.ts` aliases that specifier here.
 * It renders the Host-supplied live status; the real page is exercised by the
 * Remote's own suite and the composed e2e.
 */
import type { DashboardPageProps } from "@workspace/remote-contract"

export default function DashboardPageStub({
  liveStatus,
}: DashboardPageProps) {
  return <div data-testid="dashboard-page-stub">{liveStatus}</div>
}

import type { DashboardPageProps } from "@workspace/remote-contract"

import "../styles/remote.css"

/**
 * Contract stub. Ticket #7 replaces this with the real Dashboard page. It
 * proves the Host-supplied `liveStatus` prop flows across the federation
 * boundary.
 */
export default function DashboardPage({ liveStatus }: DashboardPageProps) {
  return (
    <div
      className="flex flex-col gap-2 p-6 text-sm"
      data-testid="dashboard-page"
      data-live-status={liveStatus}
    >
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <p className="text-muted-foreground">
        Dashboard page stub. Live status: <strong>{liveStatus}</strong>
      </p>
    </div>
  )
}

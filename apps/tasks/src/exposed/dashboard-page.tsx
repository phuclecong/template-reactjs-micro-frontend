import type { ComponentType } from "react"
import type { DashboardPageProps } from "@workspace/remote-contract"

// Registration and the stylesheet live in the expose graph (not only the
// standalone entry) so the Host's i18next instance receives the dashboard
// slice and the federation preload helper can associate the CSS with this
// expose and await it before first paint.
import "@/i18n"
import "@/styles/remote.css"

import { DashboardView } from "@/pages/dashboard"

/**
 * The tasks Remote's `./DashboardPage` expose. The Host owns the router,
 * Refine, i18n, QueryClient, shell, and live transport; it passes the live
 * connection status as a prop, and this module renders the feature body.
 */
const DashboardPage: ComponentType<DashboardPageProps> = ({ liveStatus }) => (
  <DashboardView liveStatus={liveStatus} />
)

export default DashboardPage

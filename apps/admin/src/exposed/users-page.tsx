import type { ComponentType } from "react"
import type { UsersPageProps } from "@workspace/remote-contract"

// Registration and the stylesheet live in the expose graph (not only the
// standalone entry) so the Host's i18next instance receives the users slice
// and the federation preload helper can associate the CSS with this expose and
// await it before first paint.
import "@/i18n"
import "@/styles/remote.css"

import { UsersView } from "@/pages/users"

/**
 * The admin Remote's `./UsersPage` expose. The Host owns the router, Refine,
 * i18n, QueryClient, and shell; this module only renders the feature body.
 */
const UsersPage: ComponentType<UsersPageProps> = () => <UsersView />

export default UsersPage

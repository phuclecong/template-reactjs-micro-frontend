import type { ComponentType } from "react"
import type { RolesPageProps } from "@workspace/remote-contract"

import "../styles/remote.css"

/**
 * Contract stub. Ticket #10 replaces this with the real Roles page. It exists
 * so the admin Remote's federation manifest exposes exactly the modules the
 * contract declares.
 */
const RolesPage: ComponentType<RolesPageProps> = () => (
  <div className="flex flex-col gap-2 p-6 text-sm" data-testid="roles-page">
    <h1 className="text-xl font-semibold">Roles</h1>
    <p className="text-muted-foreground">
      Roles page stub. Ticket #10 replaces it.
    </p>
  </div>
)

export default RolesPage

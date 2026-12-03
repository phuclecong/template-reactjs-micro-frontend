import { useGetIdentity } from "@refinedev/core"
import { RolesPageSkeleton } from "@/components/page-skeletons"
import type { CurrentUser } from "@workspace/shared-lib/identity"
import { RolesTable } from "./components/roles-table"

export function RolesView() {
  const { data: identity, isLoading } = useGetIdentity<CurrentUser>()

  if (isLoading || !identity) return <RolesPageSkeleton />

  return <RolesTable />
}

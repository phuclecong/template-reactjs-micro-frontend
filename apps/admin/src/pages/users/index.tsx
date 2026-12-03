import { useGetIdentity } from "@refinedev/core"
import { UsersPageSkeleton } from "@/components/page-skeletons"
import type { CurrentUser } from "@workspace/shared-lib/identity"
import { UsersTable } from "./components/users-table"

export function UsersView() {
  const { data: identity, isLoading } = useGetIdentity<CurrentUser>()

  if (isLoading || !identity) return <UsersPageSkeleton />

  return <UsersTable currentUser={identity} />
}

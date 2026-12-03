import { useGetIdentity } from "@refinedev/core"
import { TasksPageSkeleton } from "@/components/page-skeletons"
import { TasksTable } from "./components/tasks-table"
import type { CurrentUser } from "@workspace/shared-lib/identity"

export function TasksView() {
  const { data: identity, isLoading } = useGetIdentity<CurrentUser>()

  if (isLoading || !identity) return <TasksPageSkeleton />

  return <TasksTable currentUser={identity} />
}

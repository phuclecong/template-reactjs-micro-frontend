import type { ComponentType } from "react"
import type { TasksPageProps } from "@workspace/remote-contract"

// Importing the stylesheet from the exposed module (not only the standalone
// entry) lets the federation preload helper associate it with this expose and
// await it before first paint.
import "../styles/remote.css"

/**
 * Contract stub. Ticket #7 replaces this with the real Tasks page. It exists
 * now so the Remote compiles against `TasksPageProps` and publishes the
 * contract's `./TasksPage` expose.
 */
const TasksPage: ComponentType<TasksPageProps> = () => (
  <div className="flex flex-col gap-2 p-6 text-sm" data-testid="tasks-page">
    <h1 className="text-xl font-semibold">Tasks</h1>
    <p className="text-muted-foreground">
      Tasks page stub exposed by the tasks Remote.
    </p>
  </div>
)

export default TasksPage

import type { ComponentType } from "react"
import type { TasksPageProps } from "@workspace/remote-contract"

// Registration and the stylesheet live in the expose graph (not only the
// standalone entry) so the Host's i18next instance receives the tasks slice
// and the federation preload helper can associate the CSS with this expose and
// await it before first paint.
import "@/i18n"
import "@/styles/remote.css"

import { TasksView } from "@/pages/tasks"

/**
 * The tasks Remote's `./TasksPage` expose. The Host owns the router, Refine,
 * i18n, QueryClient, and shell; this module only renders the feature body.
 */
const TasksPage: ComponentType<TasksPageProps> = () => <TasksView />

export default TasksPage

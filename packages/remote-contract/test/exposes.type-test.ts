/**
 * Compile-time proof that `defineExposes` is tied to `REMOTE_CONTRACT`.
 *
 * This file is intentionally not a runtime test (it matches neither the
 * package's Vitest include nor the `*.test.ts` shape); `tsc --noEmit` is what
 * exercises it. Each `@ts-expect-error` fails typecheck if the mapping stops
 * being rejected — that is, if the contract drifts.
 */
import { defineExposes } from "../src/index"

// Valid: exactly the contract keys for `tasks`.
defineExposes("tasks", {
  "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
  "./DashboardPage": { import: "./src/exposed/dashboard-page.tsx" },
})

// Valid: key order does not matter.
defineExposes("admin", {
  "./RolesPage": { import: "./src/exposed/roles-page.tsx" },
  "./UsersPage": { import: "./src/exposed/users-page.tsx" },
})

// A missing Exposed module must be rejected.
// @ts-expect-error -- `tasks` must also expose `./DashboardPage`
defineExposes("tasks", {
  "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
})

// An extra Exposed module must be rejected.
defineExposes("tasks", {
  "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
  "./DashboardPage": { import: "./src/exposed/dashboard-page.tsx" },
  // @ts-expect-error -- `./HarnessPage` is not in the contract
  "./HarnessPage": { import: "./src/exposed/harness-page.tsx" },
})

// A renamed Exposed module must be rejected (the old key goes missing).
defineExposes("tasks", {
  // @ts-expect-error -- `tasks` exposes `./TasksPage`, not `./TaskPage`
  "./TaskPage": { import: "./src/exposed/tasks-page.tsx" },
  "./DashboardPage": { import: "./src/exposed/dashboard-page.tsx" },
})

// Exposes belong to their Remote: `admin` cannot publish a `tasks` module.
defineExposes("admin", {
  "./UsersPage": { import: "./src/exposed/users-page.tsx" },
  "./RolesPage": { import: "./src/exposed/roles-page.tsx" },
  // @ts-expect-error -- `./TasksPage` is not an admin expose
  "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
})

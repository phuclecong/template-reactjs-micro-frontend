import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The federation virtual module only exists in a Vite/MF build. Unit
      // tests resolve the Remote page to a stub; the Remote suite and the
      // composed e2e cover the real page.
      "tasks/TasksPage": fileURLToPath(
        new URL("./test/stubs/tasks-page.tsx", import.meta.url)
      ),
      "tasks/DashboardPage": fileURLToPath(
        new URL("./test/stubs/dashboard-page.tsx", import.meta.url)
      ),
      "admin/UsersPage": fileURLToPath(
        new URL("./test/stubs/users-page.tsx", import.meta.url)
      ),
      "admin/RolesPage": fileURLToPath(
        new URL("./test/stubs/roles-page.tsx", import.meta.url)
      ),
      // `@refinedev/react-table` imports the extensionless CommonJS subpath
      // `lodash/isEqual`; Vite's ESM resolver requires the file extension.
      "lodash/isEqual": "lodash/isEqual.js",
    },
    // Linked workspace packages must share the app's `react-i18next` instance;
    // otherwise their `useTranslation` sees a different provider context.
    dedupe: ["react", "react-dom", "react-i18next"],
  },
  test: {
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    include: ["test/**/*.test.{ts,tsx}"],
    server: {
      // Transform this package rather than externalizing it, so the
      // `lodash/isEqual` alias above applies.
      deps: { inline: ["@refinedev/react-table"] },
    },
  },
})

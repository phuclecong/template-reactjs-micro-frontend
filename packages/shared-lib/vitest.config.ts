import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    // Linked workspace packages must share the package's React and
    // react-i18next instances, or `useTranslation` sees a different provider.
    dedupe: ["react", "react-dom", "react-i18next"],
  },
  test: {
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    include: ["test/**/*.test.{ts,tsx}"],
  },
})

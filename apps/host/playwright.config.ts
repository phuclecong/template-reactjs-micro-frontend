import { defineConfig, devices } from "@playwright/test"

/**
 * The Host suite is the behavioural seam for the composed microfrontend: it
 * starts both Remotes and the Host together and drives them through one
 * browser. `scripts/free-ports.mjs` runs first so a stale server from another
 * worktree can never answer on any port.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm --filter tasks dev",
      url: "http://localhost:5174",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // The Dashboard now renders inside the Remote, so the Remote's build
      // environment decides the "Live demo" label. Keep it aligned with the
      // Host: tests drive Live updates themselves, never the simulator.
      env: { VITE_MOCK_LIVE_ACTIVITY: "false" },
    },
    {
      command: "pnpm --filter admin dev",
      url: "http://localhost:5175",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: "pnpm --filter host dev",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // Tests drive Live updates through their own mutation, so the mock
      // activity simulator must not race them. An empty client ID keeps the
      // suite on the demo Google path even when a developer has a real client
      // ID in a local `.env`.
      env: {
        VITE_MOCK_LIVE_ACTIVITY: "false",
        VITE_GOOGLE_CLIENT_ID: "",
      },
    },
  ],
})

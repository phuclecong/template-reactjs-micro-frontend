import path from "node:path"
import { defineConfig } from "vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { federation } from "@module-federation/vite"
import { defineExposes, sharedDependencies } from "@workspace/remote-contract"

// Tasks Remote. It exposes page components to the Host; it never owns the
// router, providers, QueryClient, or the app shell. `federation()` runs first
// so it sees the original module graph before the React/Tailwind plugins.
export default defineConfig({
  plugins: [
    federation({
      name: "tasks",
      filename: "remoteEntry.js",
      // The contract makes a missing, extra, or renamed expose a type error.
      exposes: defineExposes("tasks", {
        "./TasksPage": { import: "./src/exposed/tasks-page.tsx" },
        "./DashboardPage": { import: "./src/exposed/dashboard-page.tsx" },
      }),
      shared: sharedDependencies(),
      manifest: true,
      dts: false,
      dev: { remoteHmr: true },
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react-i18next"],
  },
  server: {
    port: 5174,
    strictPort: true,
    // Remote asset URLs must point at the Remote origin, not the Host.
    origin: "http://localhost:5174",
    cors: true,
  },
  preview: {
    port: 4174,
    strictPort: true,
    // Local parity with the deployment CORS rules: the Host (4173) loads this
    // Remote's entry and chunks cross-origin. Vite preview cannot express the
    // per-path Cache-Control rules; `pnpm serve:composed` mirrors the full
    // Vercel caching/CORS contract.
    cors: {
      origin: ["http://localhost:4173"],
      methods: ["GET", "HEAD"],
    },
  },
})

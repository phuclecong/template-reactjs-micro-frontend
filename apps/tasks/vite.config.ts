import path from "node:path"
import { defineConfig } from "vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { federation } from "@module-federation/vite"

import { shared } from "../../mf.shared.mjs"

// Tasks Remote. It exposes page components to the Host; it never owns the
// router, providers, QueryClient, or the app shell. `federation()` runs first
// so it sees the original module graph before the React/Tailwind plugins.
export default defineConfig({
  plugins: [
    federation({
      name: "tasks",
      filename: "remoteEntry.js",
      exposes: {
        "./HarnessPage": {
          import: "./src/exposed/harness-page.tsx",
        },
      },
      shared,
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
  },
})

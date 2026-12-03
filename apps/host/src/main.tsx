import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "@/styles/app.css"
import { ErrorBoundary } from "@workspace/shared-lib/components/error-boundary"
import {
  installUnhandledRejectionReporter,
  installWebVitals,
  reportError,
} from "@workspace/observability"
import { App } from "./App.tsx"

installUnhandledRejectionReporter()
installWebVitals()

createRoot(document.getElementById("root")!, {
  onUncaughtError: (error, info) => reportError(error, info),
  onCaughtError: (error, info) => reportError(error, info),
}).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)

import { createRoot } from "react-dom/client"

import "./styles/remote.css"

/**
 * Standalone development placeholder. The tasks Remote is a hot-reload target
 * for the Host, not a standalone data app: the exposed page depends on the
 * Host's router/Refine/i18n providers, which do not exist here.
 */
export function Standalone() {
  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold">Tasks Remote</h1>
      <p className="text-sm text-muted-foreground">
        This origin serves the Module Federation entry. Open the Host at
        http://localhost:5173.
      </p>
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<Standalone />)

/**
 * Shared-dependency contract for Module Federation.
 *
 * IMPORTANT: this is the single source of truth consumed by BOTH the Host and
 * the tasks Remote Vite configs. Do not duplicate the list in a config. Ticket
 * #4 moves this module into `@workspace/remote-contract`; until then it lives
 * at the repo root so both configs can import it without pulling app code.
 *
 * Only context-bearing library roots are shared. React 19 does not need a
 * separate `react/jsx-runtime` or `react-dom/client` entry: the plugin
 * materializes those from the `react` and `react-dom` roots. Do not add
 * `react/`, `react-dom/`, or `scheduler`. Workspace leaf libraries
 * (`@workspace/ui`, `@workspace/shared-lib`) are bundled per app by spec.
 */
export const shared = {
  react: {
    singleton: true,
    requiredVersion: "^19.2.6",
    strictVersion: false,
  },
  "react-dom": {
    singleton: true,
    requiredVersion: "^19.2.6",
    strictVersion: false,
  },
  "react-router-dom": {
    singleton: true,
    requiredVersion: "^7.0.2",
    strictVersion: false,
  },
  "@refinedev/core": {
    singleton: true,
    requiredVersion: "^5.0.12",
    strictVersion: false,
  },
  "@refinedev/react-router": {
    singleton: true,
    requiredVersion: "^2.0.4",
    strictVersion: false,
  },
  "@tanstack/react-query": {
    singleton: true,
    requiredVersion: "^5.105.3",
    strictVersion: false,
  },
  i18next: {
    singleton: true,
    requiredVersion: "^26.7.1",
    strictVersion: false,
  },
  "react-i18next": {
    singleton: true,
    requiredVersion: "^17.1.12",
    strictVersion: false,
  },
}

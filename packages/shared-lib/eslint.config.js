import { config } from "@workspace/eslint-config/react-internal"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    rules: {
      // Shared modules must stay app-agnostic (mirroring the design system's
      // hard rule): nothing in `packages/shared-lib` may import app source
      // (`apps/host`, `apps/tasks`, `apps/admin`).
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/*", "@/**", "apps/*", "apps/**", "**/apps/**"],
              message:
                "packages/shared-lib must not import app source (apps/host, apps/tasks, apps/admin) — keep shared modules app-agnostic.",
            },
          ],
        },
      ],
    },
  },
]

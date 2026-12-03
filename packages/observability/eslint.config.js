import { config } from "@workspace/eslint-config/base"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    rules: {
      // Observability is shared by the Host and every Remote; it must stay
      // app-agnostic and never import from an app.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/*", "apps/*", "apps/**", "**/apps/**"],
              message:
                "packages/observability must not import from an app — keep it app-agnostic.",
            },
          ],
        },
      ],
    },
  },
]

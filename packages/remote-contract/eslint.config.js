import { config } from "@workspace/eslint-config/base"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    rules: {
      // The contract is the shared source of truth for every app; it must
      // never depend on one app's source or aliases.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/*", "@/**", "apps/*", "apps/**", "**/apps/**"],
              message:
                "packages/remote-contract must not import app source (apps/host, apps/tasks, apps/admin) — keep the contract app-agnostic.",
            },
          ],
        },
      ],
    },
  },
]

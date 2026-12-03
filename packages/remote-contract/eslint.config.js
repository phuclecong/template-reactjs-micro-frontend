import { config } from "@workspace/eslint-config/base"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    languageOptions: {
      // Pin the tsconfig root to this workspace so the parser does not have to
      // infer it when several workspaces' configs are loaded together (e.g. in
      // an editor). Inference fails when more than one candidate exists.
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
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

import { config } from "@workspace/eslint-config/react-internal"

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

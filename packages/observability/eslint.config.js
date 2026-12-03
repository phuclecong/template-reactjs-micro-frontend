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

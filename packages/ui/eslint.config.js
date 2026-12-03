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
      // The design system must stay domain-agnostic (spec: "Hard rule:
      // packages/ui never imports from apps/host"): nothing in `packages/ui`
      // may import from the `apps/host` app.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/*", "@/**", "apps/*", "apps/**", "**/apps/**"],
              message:
                "packages/ui must not import from apps/host — keep the design system domain-agnostic.",
            },
          ],
        },
      ],
    },
  },
]

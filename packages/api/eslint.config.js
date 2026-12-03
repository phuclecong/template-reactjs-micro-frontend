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
    ignores: ["src/generated/**", "scripts/**"],
  },
]

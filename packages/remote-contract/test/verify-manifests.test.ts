import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { describe, it } from "vitest"

import { REMOTE_NAMES } from "../src/index"
import { assertManifestExposes, type FederationManifest } from "../src/manifest"

/**
 * CI guard: every built Remote must publish exactly the contract's Exposed
 * modules. `pnpm build` runs before `verify:manifests`, which sets
 * `REQUIRE_MANIFESTS=1`; in that mode a missing manifest is a failure. In the
 * normal `pnpm test` run (which may happen before a build) a missing `dist/`
 * is skipped so unit tests stay self-contained.
 */
const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url))
const REQUIRE_MANIFESTS = process.env.REQUIRE_MANIFESTS === "1"

describe("built federation manifests match the contract", () => {
  for (const remote of REMOTE_NAMES) {
    it(`${remote} exposes exactly the declared modules`, () => {
      const appDir = join(REPO_ROOT, "apps", remote)

      if (!existsSync(appDir)) {
        // The Remote has not been scaffolded yet (admin arrives in #8/#9).
        return
      }

      const manifestPath = join(appDir, "dist", "mf-manifest.json")
      if (!existsSync(manifestPath)) {
        if (REQUIRE_MANIFESTS) {
          throw new Error(
            `No federation manifest at ${manifestPath}. Run \`pnpm build\` before \`verify:manifests\`.`
          )
        }
        return
      }

      const manifest = JSON.parse(
        readFileSync(manifestPath, "utf8")
      ) as FederationManifest

      assertManifestExposes(remote, manifest)
    })
  }
})

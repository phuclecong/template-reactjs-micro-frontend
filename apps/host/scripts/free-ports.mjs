#!/usr/bin/env node
// Frees the Host and both Remote dev ports before Playwright starts its own
// servers. `reuseExistingServer` is enabled locally, so without this a stale
// server from another worktree could answer on 5173/5174/5175 and the suite
// would test the wrong build. Missing `lsof` or no listener is fine.

import { execSync } from "node:child_process"

const PORTS = [5173, 5174, 5175]

for (const port of PORTS) {
  let output = ""
  try {
    output = execSync(`lsof -ti tcp:${port}`, {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim()
  } catch {
    // No listener (lsof exits non-zero) — nothing to free.
    continue
  }

  const pids = output
    .split(/\s+/)
    .map(Number)
    .filter((pid) => Number.isInteger(pid) && pid > 0)

  for (const pid of pids) {
    try {
      process.kill(pid, "SIGKILL")
    } catch {
      // The process may have exited between lookup and kill.
    }
  }

  if (pids.length > 0) {
    console.log(`Freed port ${port} (pid ${pids.join(", ")})`)
  }
}

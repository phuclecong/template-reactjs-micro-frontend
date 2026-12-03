// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useBulkActions } from "@workspace/shared-lib/hooks"
import type { BulkActionConfig } from "@workspace/shared-lib/hooks"

import { createBulkHarness, type BulkCustomCall } from "./bulk-harness"
import i18n from "./i18n"

/**
 * The Tasks feature's shipped bulk-action copy now lives with the Remote. This
 * pins the shared `useBulkActions` hook against the Remote's `tasks.bulk`
 * slice and the tasks configuration (no delete action).
 */
function setup(
  respond: (call: BulkCustomCall) => Promise<{ data: unknown }>
) {
  return createBulkHarness({
    resources: [{ name: "roles" }, { name: "tasks" }],
    respond,
  })
}

type Row = { id: string; title: string }

beforeEach(async () => {
  await i18n.changeLanguage("en")
})

describe("tasks feature configuration", () => {
  it("renders the shipped Tasks copy and exposes no delete action", async () => {
    const { notifications, Wrapper } = setup(() =>
      Promise.resolve({
        data: {
          updated: 1,
          failed: [{ id: "task_2", reason: "forbidden" }],
        },
      })
    )
    const track = vi.fn()
    const config = {
      selected: [
        { id: "task_1", title: "Write brief" },
        { id: "task_2", title: "Review brief" },
      ],
      resource: "tasks",
      event: "task.bulk_action",
      keyPrefix: "tasks.bulk",
      reasons: ["not_found", "forbidden"] as const,
      track,
      describeError: () => undefined,
      onDone: vi.fn(),
      update: {
        url: "/api/tasks/bulk",
        trackData: (patch: { status?: string }) => ({
          fields: Object.keys(patch),
        }),
      },
    } satisfies BulkActionConfig<Row, { status?: string }>

    const { result } = renderHook(
      () => useBulkActions<Row, { status?: string }>(config),
      { wrapper: Wrapper }
    )

    expect(result.current.bulkDelete).toBeUndefined()

    act(() => result.current.bulkUpdate({ status: "done" }))

    await waitFor(() => expect(notifications).toHaveLength(1))
    expect(notifications[0]).toMatchObject({
      type: "error",
      message: "Updated 1 tasks, 1 failed",
      description: "Review brief: not permitted",
    })
    expect(track).toHaveBeenCalledWith("task.bulk_action", {
      action: "update",
      fields: ["status"],
      selected: 2,
      updated: 1,
      failed: 1,
    })
  })
})

import { useCallback, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  useCreate,
  useGetIdentity,
  useList,
  useNotification,
  useSubscription,
  type BaseRecord,
} from "@refinedev/core"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import "../i18n"
// Importing the stylesheet here (not only from the standalone `main.tsx`) is
// what lets the federation preload helper attach it to this expose.
import "../styles/remote.css"

export type LiveStatus = "offline" | "connecting" | "live" | "reconnecting"

export type HarnessPageProps = {
  liveStatus: LiveStatus
}

declare global {
  interface Window {
    /**
     * Temporary spike wiring: the Host publishes its QueryClient so this page
     * can prove the Remote reads the same instance. Removed in ticket #7.
     */
    __HOST_QUERY_CLIENT__?: unknown
  }
}

type HarnessTask = BaseRecord & {
  id: string
  title: string
}

/**
 * The temporary composition harness. Ticket #7 replaces this with the real
 * Tasks pages. It exists only to prove, across the federation boundary, that
 * the Host's providers/context flow into a Remote: Refine data and live hooks,
 * TanStack Query, React Router, i18next, notifications, the Host live status,
 * and Host-owned Tailwind tokens.
 */
export default function HarnessPage({ liveStatus }: HarnessPageProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { open } = useNotification()
  const [counter, setCounter] = useState(0)

  const { data: identity } = useGetIdentity<{ name?: string }>()

  const { result } = useList<HarnessTask>({
    resource: "tasks",
    liveMode: "off",
    pagination: { currentPage: 1, pageSize: 5 },
    sorters: [{ field: "title", order: "asc" }],
    queryOptions: { staleTime: 0 },
  })

  // Opens the Host's SSE channel through the shared Refine live provider. The
  // Host's live-status store flips offline -> connecting -> live, which the
  // `liveStatus` prop renders back into this Remote page.
  const handleLiveEvent = useCallback(() => undefined, [])
  useSubscription({
    channel: "resources/tasks",
    types: ["created", "updated", "deleted"],
    onLiveEvent: handleLiveEvent,
  })

  const { mutate: createTask, mutation } = useCreate<HarnessTask>({
    resource: "tasks",
    successNotification: false,
    mutationOptions: {
      onSuccess: (created) => {
        open?.({
          type: "success",
          message: t("harness.createSuccess"),
          description: created.data.title,
        })
      },
    },
  })

  const tasks = result.data
  const total = result.total ?? tasks.length
  const language = i18n.resolvedLanguage ?? i18n.language
  const queryClientMatch = queryClient === window.__HOST_QUERY_CLIENT__

  return (
    <div
      className="flex flex-col gap-6 p-6 text-sm"
      data-testid="mf-harness"
      data-live-status={liveStatus}
      data-query-client-match={String(queryClientMatch)}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{t("harness.title")}</h1>
          <p className="text-muted-foreground">{t("harness.subtitle")}</p>
        </div>
        <p
          className="bg-primary px-3 py-1 text-primary-foreground"
          data-testid="mf-live-status"
        >
          {t("harness.liveStatus")}: <strong>{liveStatus}</strong>
        </p>
      </header>

      <section className="flex flex-col gap-1">
        <h2 className="font-semibold">{t("harness.identity")}</h2>
        <p data-testid="mf-identity">{identity?.name ?? "—"}</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("harness.tasks")}</h2>
        <p data-testid="mf-task-count">{t("harness.taskCount", { count: total })}</p>
        <ul className="list-disc pl-5" data-testid="mf-task-titles">
          {tasks.slice(0, 3).map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
        </ul>
        <button
          type="button"
          className="w-fit border border-border px-3 py-1"
          disabled={mutation.isPending}
          onClick={() => createTask({ values: { title: t("harness.createdTitle") } })}
          data-testid="mf-create-task"
        >
          {t("harness.createTask")}
        </button>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("harness.counter")}</h2>
        <div className="flex items-center gap-2">
          <output data-testid="mf-counter">{counter}</output>
          <button
            type="button"
            className="border border-border px-3 py-1"
            onClick={() => setCounter((value) => value + 1)}
            data-testid="mf-increment"
          >
            {t("harness.increment")}
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("harness.queryClient")}</h2>
        <p data-testid="mf-query-client-match">
          {queryClientMatch
            ? t("harness.queryClientMatch")
            : t("harness.queryClientMismatch")}
        </p>
        <p data-testid="mf-language">
          {t("harness.language")}: {language}
        </p>
      </section>

      <section className="flex flex-wrap items-center gap-3">
        <Link className="underline" to="/tasks" data-testid="mf-link-tasks">
          {t("harness.goToTasks")}
        </Link>
        <button
          type="button"
          className="underline"
          onClick={() => navigate("/dashboard")}
          data-testid="mf-navigate-dashboard"
        >
          {t("harness.goToDashboard")}
        </button>
      </section>

      <section className="flex flex-wrap gap-4">
        <div
          className="bg-[rgb(1,2,3)] text-white p-4"
          data-testid="mf-utility-proof"
        >
          {t("harness.utilityProof")}
        </div>
        <div
          className="bg-primary text-primary-foreground p-4"
          data-testid="mf-token-proof"
        >
          {t("harness.tokenProof")}
        </div>
      </section>
    </div>
  )
}

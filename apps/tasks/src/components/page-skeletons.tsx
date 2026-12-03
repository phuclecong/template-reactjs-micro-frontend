import { useTranslation } from "react-i18next"
import { TablePageLayout } from "@workspace/shared-lib/components/table-page-layout"
import { TableSkeleton } from "@workspace/shared-lib/components/table-skeleton"
import { DEFAULT_PAGE_SIZE } from "@workspace/shared-lib/hooks/table-defaults"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { TASK_SKELETON_COLUMN_WIDTHS } from "@/pages/tasks/utils/column-widths"

type BarProps = {
  height: number
  width: number
}

function Bar({ height, width }: BarProps) {
  return <Skeleton style={{ height, width }} />
}

/**
 * Tasks-shaped loading surface that reserves the layout the real table will
 * occupy while `useGetIdentity` resolves. It uses the Remote's own column
 * widths and `tasks.loading` copy; the Host's generic route fallback stays
 * deliberately feature-agnostic.
 *
 * The skeleton renders no `<table>`/column-header/pagination semantics, so it
 * cannot race the e2e table assertions.
 */
export function TasksPageSkeleton() {
  const { t } = useTranslation()

  return (
    <TablePageLayout>
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        aria-hidden="true"
      >
        <Bar height={28} width={96} />
        <Bar height={32} width={120} />
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-48" />
      </div>
      <TableSkeleton
        columnWidths={TASK_SKELETON_COLUMN_WIDTHS}
        rowCount={DEFAULT_PAGE_SIZE}
        label={t("tasks.loading")}
      />
    </TablePageLayout>
  )
}

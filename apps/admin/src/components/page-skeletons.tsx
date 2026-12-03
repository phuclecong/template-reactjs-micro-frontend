import { useTranslation } from "react-i18next"
import { TablePageLayout } from "@workspace/shared-lib/components/table-page-layout"
import { TableSkeleton } from "@workspace/shared-lib/components/table-skeleton"
import { DEFAULT_PAGE_SIZE } from "@workspace/shared-lib/hooks/table-defaults"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { ROLE_SKELETON_COLUMN_WIDTHS } from "@/pages/roles/utils/column-widths"
import { USER_SKELETON_COLUMN_WIDTHS } from "@/pages/users/utils/column-widths"

/**
 * Users-shaped loading surface that reserves the layout the real table will
 * occupy while `useGetIdentity` resolves. It uses the Remote's own column
 * widths and `users.loading` copy; the Host's generic route fallback stays
 * deliberately feature-agnostic.
 *
 * The skeleton renders no `<table>`/column-header/pagination semantics, so it
 * cannot race the e2e table assertions.
 */
export function UsersPageSkeleton() {
  const { t } = useTranslation()

  return (
    <TablePageLayout>
      <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-48" />
      </div>
      <TableSkeleton
        columnWidths={USER_SKELETON_COLUMN_WIDTHS}
        rowCount={DEFAULT_PAGE_SIZE}
        label={t("users.loading")}
      />
    </TablePageLayout>
  )
}

/**
 * Roles-shaped loading surface: the list heading with its create affordance,
 * then the table geometry. It uses the Remote's own column widths and
 * `roles.loading` copy; the Host's generic route fallback stays deliberately
 * feature-agnostic.
 *
 * The skeleton renders no `<table>`/column-header/pagination semantics, so it
 * cannot race the e2e table assertions.
 */
export function RolesPageSkeleton() {
  const { t } = useTranslation()

  return (
    <TablePageLayout>
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        aria-hidden="true"
      >
        <Skeleton style={{ height: 28, width: 96 }} />
        <Skeleton style={{ height: 32, width: 120 }} />
      </div>
      <TableSkeleton
        columnWidths={ROLE_SKELETON_COLUMN_WIDTHS}
        rowCount={DEFAULT_PAGE_SIZE}
        label={t("roles.loading")}
      />
    </TablePageLayout>
  )
}

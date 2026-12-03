import type { RoleSummary, UserRecord } from "@workspace/api/schemas"

export type { CurrentUser } from "@workspace/shared-lib/identity"

/**
 * A User response row. The stored password and Google subject never appear in a
 * response, and the legacy scalar Role projection is no longer read: the table
 * renders the Role set carried by `roles` instead.
 */
export type UserRow = Omit<
  UserRecord,
  "password" | "googleSub" | "roleId" | "roleIds"
> & {
  /** Every Role the User holds, sorted by title by the API. */
  roles: RoleSummary[]
}

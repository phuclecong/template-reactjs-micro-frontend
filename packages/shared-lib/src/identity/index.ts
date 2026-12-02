import type { RoleSummary } from "@workspace/api/service"

/**
 * Cross-feature identity view types. The Host and every Remote read the same
 * shapes, so no feature needs to import another feature's source for a type.
 */

/** The signed-in User as the auth session holds it. */
export interface SessionUser {
  id: string
  name: string
  email: string
  /** Every Role the User holds. This is the single source of Role identity. */
  roles: RoleSummary[]
}

/** The identity subset the app shell and sidebar render in the footer. */
export type ShellUser = Pick<SessionUser, "name" | "email" | "roles">

/**
 * The identity the tables read from the auth provider. Users hold a Role set,
 * so gating derives from every held Role id rather than a scalar.
 */
export type CurrentUser = Pick<SessionUser, "id" | "roles">

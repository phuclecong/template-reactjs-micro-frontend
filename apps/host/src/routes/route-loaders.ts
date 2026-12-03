import type { AnyComponent } from "@workspace/shared-lib/utils/lazy-with-retry"

import { observeFederationVersionMismatches } from "@/utils/federation-version-observer"

/**
 * Loose component bound: a Remote route may take props (the Dashboard takes
 * the Host's `liveStatus`), so the map cannot require `ComponentType<{}>`.
 * The prop shape is checked at the `DashboardRoute` call site.
 */
type RouteModule = { default: AnyComponent }

/**
 * Shared map from URL path to the route's dynamic import. It is the single
 * source of truth for both `React.lazy` in `App` and intent prefetching, so a
 * hovered link warms the exact module the route will render.
 *
 * Route modules export named components; the adapters give `React.lazy` the
 * default export it expects. Nothing here is invoked at module load, so no
 * route chunk is requested at startup or while idle.
 */
export const routeLoaders = {
  "/login": () =>
    import("@/routes/login").then((module) => ({
      default: module.LoginPage,
    })),
  "/register": () =>
    import("@/routes/register").then((module) => ({
      default: module.RegisterPage,
    })),
  "/forgot-password": () =>
    import("@/routes/forgot-password").then((module) => ({
      default: module.ForgotPasswordPage,
    })),
  "/reset-password": () =>
    import("@/routes/reset-password").then((module) => ({
      default: module.ResetPasswordPage,
    })),
  // Remote route: the specifier is a literal so the federation plugin can
  // analyze it. `prefetchRoute` calls this same loader, so intent warms the
  // Remote entry; nothing imports it at module evaluation. `DashboardRoute`
  // supplies the `liveStatus` prop.
  "/dashboard": () =>
    import("tasks/DashboardPage").then((module) => {
      observeFederationVersionMismatches("tasks")
      return { default: module.default }
    }),
  // Remote route: the specifier is a literal so the federation plugin can
  // analyze it. `prefetchRoute` calls this same loader, so intent warms the
  // Remote entry; nothing imports it at module evaluation.
  "/tasks": () =>
    import("tasks/TasksPage").then((module) => {
      observeFederationVersionMismatches("tasks")
      return { default: module.default }
    }),
  // Remote route: the specifier is a literal so the federation plugin can
  // analyze it. `prefetchRoute` calls this same loader, so intent warms the
  // admin Remote entry; nothing imports it at module evaluation.
  "/users": () =>
    import("admin/UsersPage").then((module) => {
      observeFederationVersionMismatches("admin")
      return { default: module.default }
    }),
  // Remote route: the specifier is a literal so the federation plugin can
  // analyze it. `prefetchRoute` calls this same loader, so intent warms the
  // admin Remote entry; nothing imports it at module evaluation.
  "/roles": () =>
    import("admin/RolesPage").then((module) => {
      observeFederationVersionMismatches("admin")
      return { default: module.default }
    }),
  "/settings": () =>
    import("@/routes/settings").then((module) => ({
      default: module.SettingsPage,
    })),
  "/profile": () =>
    import("@/routes/profile").then((module) => ({
      default: module.ProfilePage,
    })),
} satisfies Record<string, () => Promise<RouteModule>>

export type RoutePath = keyof typeof routeLoaders

export function isRoutePath(path: string): path is RoutePath {
  return Object.hasOwn(routeLoaders, path)
}

/**
 * Warms a route chunk on user intent. Unknown paths (for example a future
 * route) are ignored, and a failed optimistic import is swallowed: the route
 * render itself owns the real failure surface.
 */
export function prefetchRoute(path: string): Promise<unknown> {
  if (!isRoutePath(path)) return Promise.resolve()
  return routeLoaders[path]().catch(() => undefined)
}

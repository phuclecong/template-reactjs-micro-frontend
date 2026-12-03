import type { ComponentType, ReactNode } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import type { DashboardPageProps } from "@workspace/remote-contract"
import { RetryableLazy } from "@workspace/shared-lib/components/retryable-lazy"
import type { AnyComponent } from "@workspace/shared-lib/utils/lazy-with-retry"
import { ThemeProvider } from "@/components/theme-provider"
import {
  AuthPageSkeleton,
  ProfilePageSkeleton,
  SettingsPageSkeleton,
  TablePageSkeleton,
} from "@/components/page-skeletons"
import { Providers } from "@/providers"
import { useLiveStatus } from "@/providers/live-provider"
import { ProtectedRoute, RedirectIfAuthed } from "@/routes/protected-route"
import { AppShellLayout } from "@/routes/app-shell-layout"
import { routeLoaders, type RoutePath } from "@/routes/route-loaders"

// Route views are split out of the entry chunk. `routeLoaders` is also used by
// sidebar/breadcrumb intent prefetching, so both paths share one import. Each
// route owns a chunk error boundary so a failed import offers a retry instead
// of blanking the shell. The guards, shell, providers, and this component stay
// eager.
function LazyRoute({
  path,
  fallback,
}: {
  path: RoutePath
  fallback: ReactNode
}) {
  return (
    <RetryableLazy<AnyComponent>
      // A route change reuses this component position; the key makes React
      // mount a fresh lazy component instead of keeping the previous route.
      key={path}
      loader={routeLoaders[path]}
      props={{}}
      fallback={fallback}
    />
  )
}

/**
 * `/dashboard` is the tasks Remote's expose and the only Remote page with
 * props. The live transport stays in the Host: this route element reads the
 * connection status and passes it across the federation boundary. Keeping the
 * loader in `routeLoaders` means intent prefetch still warms the Remote.
 */
function DashboardRoute() {
  const liveStatus = useLiveStatus()

  return (
    <RetryableLazy<ComponentType<DashboardPageProps>>
      key="/dashboard"
      loader={routeLoaders["/dashboard"]}
      props={{ liveStatus }}
      fallback={<TablePageSkeleton />}
    />
  )
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <Providers>
          <Routes>
            {/* Default entry point; ProtectedRoute bounces unauthenticated
                visitors on to /login. */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route element={<RedirectIfAuthed />}>
              <Route
                path="/login"
                element={
                  <LazyRoute path="/login" fallback={<AuthPageSkeleton />} />
                }
              />
              <Route
                path="/register"
                element={
                  <LazyRoute path="/register" fallback={<AuthPageSkeleton />} />
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <LazyRoute
                    path="/forgot-password"
                    fallback={<AuthPageSkeleton />}
                  />
                }
              />
            </Route>
            {/* Public on purpose: a reset link must open whether the visitor is
                signed in or signed out. Completing the reset clears the session. */}
            <Route
              path="/reset-password"
              element={
                <LazyRoute
                  path="/reset-password"
                  fallback={<AuthPageSkeleton />}
                />
              }
            />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShellLayout />}>
                <Route path="/dashboard" element={<DashboardRoute />} />
                <Route
                  path="/tasks"
                  element={
                    <LazyRoute
                      path="/tasks"
                      fallback={<TablePageSkeleton />}
                    />
                  }
                />
                <Route
                  path="/users"
                  element={
                    <LazyRoute
                      path="/users"
                      fallback={<TablePageSkeleton kind="users" />}
                    />
                  }
                />
                <Route
                  path="/roles"
                  element={
                    <LazyRoute
                      path="/roles"
                      fallback={<TablePageSkeleton kind="roles" />}
                    />
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <LazyRoute
                      path="/settings"
                      fallback={<SettingsPageSkeleton />}
                    />
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <LazyRoute
                      path="/profile"
                      fallback={<ProfilePageSkeleton />}
                    />
                  }
                />
              </Route>
            </Route>
          </Routes>
        </Providers>
      </ThemeProvider>
    </BrowserRouter>
  )
}

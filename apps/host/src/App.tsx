import type { ReactNode } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { RetryableLazy } from "@workspace/shared-lib/components/retryable-lazy"
import { ThemeProvider } from "@/components/theme-provider"
import {
  AuthPageSkeleton,
  DashboardPageSkeleton,
  ProfilePageSkeleton,
  SettingsPageSkeleton,
  TablePageSkeleton,
} from "@/components/page-skeletons"
import { Providers } from "@/providers"
import { useLiveStatus } from "@/providers/live-provider"
import { ProtectedRoute, RedirectIfAuthed } from "@/routes/protected-route"
import { AppShellLayout } from "@/routes/app-shell-layout"
import {
  harnessPageLoader,
  routeLoaders,
  type RoutePath,
} from "@/routes/route-loaders"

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
    <RetryableLazy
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
 * Temporary spike route: the tasks Remote harness reads the Host's live-status
 * store and receives it as a prop, proving Host state flows into a Remote.
 * Removed in ticket #7 in favour of the real Tasks pages.
 */
function MfHarnessRoute({ fallback }: { fallback: ReactNode }) {
  const liveStatus = useLiveStatus()

  return (
    <RetryableLazy
      loader={harnessPageLoader}
      props={{ liveStatus }}
      fallback={fallback}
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
                <Route
                  path="/dashboard"
                  element={
                    <LazyRoute
                      path="/dashboard"
                      fallback={<DashboardPageSkeleton />}
                    />
                  }
                />
                <Route
                  path="/tasks"
                  element={
                    <LazyRoute
                      path="/tasks"
                      fallback={<TablePageSkeleton kind="tasks" />}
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
                {/* TEMPORARY (spike #3): proves lazy federation composition.
                    Removed by ticket #7. */}
                <Route
                  path="/mf-harness"
                  element={
                    <MfHarnessRoute fallback={<SettingsPageSkeleton />} />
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

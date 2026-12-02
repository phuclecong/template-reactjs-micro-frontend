import { Refine } from "@refinedev/core"
import routerProvider from "@refinedev/react-router"
import {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
} from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Toaster } from "@workspace/ui/components/sonner"

import { authProvider } from "@/providers/auth-provider"
import { accessControlProvider } from "@/providers/access-control-provider"
import { auditLogProvider } from "@/providers/audit-log-provider"
import { dataProvider } from "@/providers/data-provider"
import { i18nProvider } from "@/providers/i18n-provider"
import { liveProvider } from "@/providers/live-provider"
import { notificationProvider } from "@/providers/notification-provider"
import { applyPersistedLocale } from "@/utils/i18n"

declare global {
  interface Window {
    /**
     * TEMPORARY (spike #3): the Host publishes its single QueryClient so the
     * federated harness can prove the Remote resolves the same instance.
     * Removed by ticket #7.
     */
    __HOST_QUERY_CLIENT__?: QueryClient
  }
}

/**
 * Single Refine backbone (ADR-0002): every cross-cutting provider is wired
 * here — data, live, auth, access-control, notifications, i18n, and audit-log.
 * Routes render as children inside `<Refine>` so the hooks resolve their
 * context. The live provider is inert until a page subscribes (ADR-0027).
 *
 * Children render immediately. Transports start the mock worker lazily on the
 * first `/api` request (`@/utils/mock-worker`), never as a startup gate, so
 * `/login` paints and accepts input before the worker exists.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  // One QueryClient for the whole app. `<Refine>` otherwise creates its own
  // client from `options.reactQuery.clientConfig`, silently shadowing the
  // provider's instance; passing the same object keeps the outer provider,
  // Refine's hooks, and (through the shared singleton) every Remote on one
  // client. The explicit defaults reproduce Refine's own defaults.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            placeholderData: keepPreviousData,
          },
        },
      })
  )

  useEffect(() => {
    applyPersistedLocale()
    // TEMPORARY (spike #3): publish the Host client for the harness proof.
    window.__HOST_QUERY_CLIENT__ = queryClient
    return () => {
      delete window.__HOST_QUERY_CLIENT__
    }
  }, [queryClient])

  return (
    <QueryClientProvider client={queryClient}>
      <Refine
        routerProvider={routerProvider}
        dataProvider={dataProvider}
        liveProvider={liveProvider}
        authProvider={authProvider}
        accessControlProvider={accessControlProvider}
        notificationProvider={notificationProvider}
        i18nProvider={i18nProvider}
        auditLogProvider={auditLogProvider}
        options={{
          syncWithLocation: true,
          disableTelemetry: true,
          reactQuery: { clientConfig: queryClient },
        }}
      >
        {children}
      </Refine>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  )
}

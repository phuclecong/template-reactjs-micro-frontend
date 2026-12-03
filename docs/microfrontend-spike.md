# Microfrontend spike and kill-switch

Before feature code moved into Remotes, an isolated spike proved that Module
Federation could satisfy the Host/Remote contract without weakening the shell.
This page records the acceptance criteria, the stop condition, and the verified
outcome. The architecture decisions that depend on it are
[ADR-0028](adr/0028-route-level-microfrontends-module-federation.md) and
[ADR-0029](adr/0029-independent-remote-deployment.md).

## Acceptance criteria

The spike passed only if all seven held with browser evidence:

1. **A separately served Remote renders inside the Host.** The Host loads a
   literal dynamic `import("<remote>/<Module>")` in development and in a
   production build served from separate origins.
2. **Shared context works in both directions.** Refine hooks (`useGetIdentity`,
   `useList`, `useCreate`), React Router (`useNavigate`, `Link`), i18next
   (`useTranslation`), notifications, and local `useState` all work inside the
   Remote against the Host's provider tree, with one React and one QueryClient.
3. **Host-owned props cross the boundary.** A Host-supplied live-status value
   renders in the Remote and updates in place.
4. **Remote styles apply before first paint.** The Remote's Tailwind utilities,
   including classes using Host token values, are computed at the first DOM
   commit of the Remote page: no unstyled flash.
5. **The production build works.** Both apps build, the Remote's manifest
   associates its stylesheet with the Exposed module, and a static preview
   renders the Remote correctly.
6. **Cross-federation HMR works.** Editing Remote component text and CSS inside
   the running Host updates without a full page reload, or the documented
   `remoteHmr: "full-reload"` fallback is acceptable.
7. **Remotes stay lazy.** No Remote entry or manifest is requested at startup
   or while idle; the first request to the Remote origin happens on navigation
   (or intent prefetch).

## Kill-switch / stop condition

Stop and do not move feature code if any of these fail:

- **Context sharing fails** — a second React, QueryClient, Router, Refine, or
  i18next instance appears, or hooks throw/return empty context in production.
- **CSS-before-paint fails** — the Remote page renders unstyled, or its
  stylesheet cannot be made deterministic without over-fetching.
- **The production build fails** — the federated build or static preview
  cannot serve the Remote, or the Host cannot keep Remote entries off startup.
- **A missing handoff capability has no documented fallback.** If HMR, CSS, or
  the share scope misbehaves, the documented fallbacks
  (`remoteHmr: "full-reload"`, `bundleAllCSS`, manifest-driven CSS preload)
  must be acceptable before proceeding.

## Verified outcome

**Verdict: PASS — the kill-switch was not triggered.** Stack verified: Vite
8.0.16 (Rolldown), `@module-federation/vite` 1.25.2, React/React DOM 19.2.6,
React Router 7, Refine 5, TanStack Query 5, Tailwind 4, headless Chromium.

Evidence recorded by the spike:

- **Lazy loading.** With `shareStrategy: "loaded-first"` and dynamic-only
  imports, the Host HTML contained no Remote origin, the plugin's preload list
  had no Remote entries or manifests, and the browser made zero requests to the
  Remote origin before navigation. After navigation it fetched the Remote entry,
  its exposed chunk, and its CSS. The default `version-first` strategy did
  preload the Remote entry, which is why the Host pins `loaded-first`.
- **Context sharing.** A Remote rendered `useState`, `createPortal`, React
  Router navigation, Refine list/create/identity hooks, i18next translations,
  and a Host notification toast against the Host's singletons. A
  `QueryClient` identity probe matched in development and production. No
  invalid-hook-call or empty-context error appeared.
- **CSS before paint.** A MutationObserver captured the first DOM commit of the
  Remote page and found the expected computed background, foreground, and
  spacing already applied. The Remote stylesheet was associated with the
  Exposed module and contained utilities but no preflight and no palette
  values; the Host supplied the tokens.
- **Production.** Both builds succeeded, the Remote manifest listed the
  Exposed module's CSS, and the static preview passed the same checks.
- **HMR.** Component text and a Tailwind utility changed in the running Host
  without a full reload; the documented fallback was not needed.

The gate was met before any feature code moved from `apps/host` into a Remote.
The implementation later kept the load-bearing decisions: `loaded-first`,
dynamic-only literal imports, `react`/`react-dom` roots as singletons, leaf
libraries bundled per app, tokens and preflight owned by the Host, and the
`remote-utilities` CSS layer.

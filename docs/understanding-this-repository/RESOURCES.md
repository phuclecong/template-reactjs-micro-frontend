# Repository understanding — resources

## Knowledge

### This repository (primary)

- [README](../../README.md)
  The front door: topology, ports, ownership, commands, and the development
  workflow. Use for: orientation and any "how do I run it?" question.
- [GLOSSARY](../../GLOSSARY.md)
  The canonical language of the project. Use for: every domain term before
  inventing a synonym.
- [Architecture decision records](../adr/)
  The "why" behind the structure. Start with ADR-0028 (Module Federation) and
  ADR-0029 (independent deployment). Use for: explaining why a boundary exists.
- [Adding a third Remote](../adding-a-remote.md)
  The complete recipe for extending the topology. Use for: new Remote work and
  as a checklist for how the existing pieces fit.
- [Deployment guide](../deployment.md)
  Vercel projects, environment variables, caching, CORS, publish order, and
  rollback. Use for: anything about running in production.
- [Microfrontend spike](../microfrontend-spike.md)
  The acceptance criteria and evidence that proved the federation design. Use
  for: understanding the load-bearing constraints (shared singletons, CSS
  before paint, lazy Remotes).
- [App READMEs](../../apps/host/README.md)
  Per-application ownership, routes, commands, and rules. Use for: "where does
  this code live?"

### External, official documentation

- [Module Federation](https://module-federation.io/)
  The composition model used by the Host and Remotes. Use for: `exposes`,
  `remotes`, `shared`, share scope, and load-time behaviour.
- [Refine documentation](https://refine.dev/docs/)
  The data/auth backbone (`useTable`, `useList`, `useGetIdentity`,
  `useCustomMutation`, providers). Use for: any data or auth hook question.
- [React Router](https://reactrouter.com/)
  Routing, `Link`, `Outlet`, `Navigate`, and nested layouts. Use for: the Host
  route table and guards.
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
  The caching/invalidation layer Refine wraps. Use for: cache and refetch
  behaviour.
- [TanStack Table](https://tanstack.com/table/latest/docs/introduction)
  The headless table engine behind `@refinedev/react-table`. Use for: columns,
  sorting, row selection, and virtualization.
- [Vite guide](https://vite.dev/guide/)
  Dev server, build, environment variables, and plugin order. Use for: Vite
  config questions.
- [MSW documentation](https://mswjs.io/docs/)
  The in-browser mock API and its Node test server. Use for: the mock worker,
  handlers, and SSE mocking.
- [OpenAPI 3.0.3 specification](https://spec.openapis.org/oas/v3.0.3.html)
  The API contract format. Use for: `packages/api/openapi.yaml` questions.
- [i18next](https://www.i18next.com/overview/getting-started)
  The i18n engine and resource bundles. Use for: translation slices.
- [Tailwind CSS](https://tailwindcss.com/docs)
  Utility classes, layers, and `@source`. Use for: the Host/Remote CSS split.
- [pnpm workspaces](https://pnpm.io/workspaces)
  The workspace layout and linking. Use for: `workspace:*` dependencies.
- [Turborepo](https://turborepo.com/docs)
  Task graph, caching, and `globalEnv`. Use for: root scripts and CI caching.
- [Playwright](https://playwright.dev/docs/intro)
  End-to-end tests and `webServer`. Use for: the composed Host suite.
- [Vitest](https://vitest.dev/guide/)
  Unit test runner and config. Use for: workspace test setup.
- [Storybook](https://storybook.js.org/docs)
  Component workshop and interaction tests. Use for: `packages/ui`.
- [Vercel documentation](https://vercel.com/docs)
  Deployment, headers, caching, and aliases. Use for: the deployment guide's
  platform behaviour.
- [MDN: EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
  Native server-sent events. Use for: the custom Live provider.

## Wisdom (Communities)

- [Refine Discord](https://discord.gg/yF2AfzVgza)
  High-signal help on Refine hooks and providers. Use for: "which hook should I
  use?" and provider integration questions.
- [Module Federation GitHub discussions](https://github.com/module-federation/core/discussions)
  Maintainers and advanced users discuss share scope and build issues. Use for:
  federation behaviour that the docs do not cover.
- [MSW GitHub discussions](https://github.com/mswjs/msw/discussions)
  Practical help with handlers, browser workers, and Node tests. Use for: mock
  API edge cases.

## Gaps

- No official Refine + Module Federation recipe exists; this repo's ADR-0028 and
  `packages/remote-contract` are the local source of truth.
- No production environment is provisioned in the repo, so deployment guidance
  is a procedure rather than tested infrastructure.

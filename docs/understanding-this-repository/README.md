# Understanding this repository

A short onboarding course for a junior developer joining
`template-reactjs-micro-frontend`. It takes you from "what am I looking at?" to
"here is how I make a safe change and get it through CI".

Each lesson is self-contained, roughly 8–15 minutes, and links to the real
files. There are **no quizzes** — read the lesson, open the files, follow the
trace. If something is unclear, ask your teacher (Claude) in the session.

> **Source of truth:** the repository. If a lesson drifts from the code, trust
> the code and tell your teacher.

## The lessons

| #                                                | Lesson                                      | One tangible win                                            |
| ------------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------- |
| [0001](./0001-orientation-and-run-the-app.md)    | Orientation and running the app             | Start all three apps and know which origin is which         |
| [0002](./0002-trace-one-page-request.md)         | Trace one page request                      | Follow `/tasks` from click to API response and back         |
| [0003](./0003-host-remote-ownership.md)          | Host, Remote, and shared package ownership  | Decide where a change belongs                               |
| [0004](./0004-module-federation-in-this-repo.md) | How Module Federation works here            | Explain exposes, shared singletons, and lazy loading        |
| [0005](./0005-contract-and-guards.md)            | The Federation contract and its guards      | Read and update the contract without breaking CI            |
| [0006](./0006-openapi-first-data-layer.md)       | The OpenAPI-first data layer                | Follow a request through MSW, or point it at a real backend |
| [0007](./0007-auth-and-role-authorization.md)    | Authentication and Role authorization       | Explain the two layers of auth and where enforcement lives  |
| [0008](./0008-tables-url-state-bulk.md)          | Tables, URL state, and bulk actions         | Read the shared table shell and its write lifecycle         |
| [0009](./0009-i18n-and-css-across-boundaries.md) | i18n and CSS across the federation boundary | Add a string or a style in the right owner                  |
| [0010](./0010-testing-and-ci.md)                 | Testing and CI                              | Know which test catches which class of bug                  |
| [0011](./0011-deploy-and-operate.md)             | Deploying and operating the three apps      | Explain caching, CORS, publish order, and rollback          |
| [0012](./0012-change-recipes.md)                 | Change recipes                              | Make common changes by copying the existing pattern         |

## Reference

Print-friendly, revisitable summaries:

- [Repository map](./reference/repo-map.md) — annotated tree and "where do I
  look for X?"
- [Request lifecycle](./reference/request-lifecycle.md) — the full path from a
  click to the API and back
- [Federation contract cheat sheet](./reference/federation-contract.md) —
  contract API, guards, and the change checklist
- [Commands, ports, and environment](./reference/commands-and-env.md) — run,
  test, build, and configure
- [Decision index](./reference/decision-index.md) — every ADR in one line
- [Course glossary](./reference/glossary.md) — architecture terms, with the
  canonical domain glossary linked first

## Workspace files

- [MISSION.md](./MISSION.md) — why this course exists and what success means
- [RESOURCES.md](./RESOURCES.md) — trusted sources behind the lessons
- [NOTES.md](./NOTES.md) — teaching preferences and working notes

## A suggested reading order

1. Lessons 0001–0004 build the mental model.
2. Lessons 0005–0006 cover the two contracts that hold the system together.
3. Lessons 0007–0009 go deep on the three cross-cutting concerns you will touch
   most: auth, tables, and presentation.
4. Lessons 0010–0012 turn understanding into safe action: tests, deployment,
   and recipes.

Read the root [`GLOSSARY.md`](../../GLOSSARY.md) once before lesson 0003. The
course uses its terms exactly.

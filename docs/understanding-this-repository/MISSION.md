# Mission: Understand this repository

## Why

A junior developer is joining this codebase and needs to become independently
productive: able to find the right file, trace a feature end to end, and make a
change without breaking the Host/Remote boundary or the CI gates. The goal is
working understanding of *this* repository, not a general React course.

## Success looks like

- Run the Host and both Remotes locally, sign in, and explain what each origin
  is for.
- Trace any route from the URL, through the route loader and Remote boundary,
  into Refine, out to the API, and back to the rendered table.
- Decide whether a change belongs in `apps/host`, `apps/tasks`, `apps/admin`,
  or a `packages/*` workspace — and explain why.
- Add a page, route, or API endpoint by following the existing patterns.
- Read a red CI run and know which gate failed and what it protects.

## Constraints

- The learner is junior; assume React and TypeScript familiarity but no prior
  Module Federation, Refine, or MSW experience.
- No quizzes or retrieval questions. Lessons are explanatory and practical.
- Lessons are short, one tangible idea each, and saved in `docs/note/`.
- The repository is the primary source of truth; lessons link to the exact
  files. If a lesson and the code disagree, the code wins.

## Out of scope

- General React, TypeScript, or CSS tutorials.
- Implementing the FastAPI backend or provisioning Vercel projects.
- Re-litigating architecture decisions; the ADRs explain the "why".
- Deep dives into every UI component in `packages/ui`.

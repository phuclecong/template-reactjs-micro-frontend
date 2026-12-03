# 0009 — i18n and CSS across the federation boundary

**Outcome:** you can add a translation string or a style in the correct owner,
and explain why a Remote ships neither tokens nor a second i18next instance.
**Time:** ~12 minutes.

## i18n: one engine, many slices

The **Host owns the engine**:

- [`apps/host/src/utils/i18n.ts`](../../apps/host/src/utils/i18n.ts) initializes
  i18next with `en` and `vi`, persists the locale to localStorage + a cookie,
  and sets `document.documentElement.lang`.
- [`i18n-provider.ts`](../../apps/host/src/providers/i18n-provider.ts) delegates
  Refine's `useTranslate` / `useSetLocale` to that same instance.

Each **Remote owns its translation slice**:

- `apps/tasks/src/i18n/{en,vi}.ts` — `tasks`, `taskDialog`, `dashboard`
- `apps/admin/src/i18n/{en,vi}.ts` — `users`, `roles`
- `apps/<remote>/src/i18n.ts` registers both locales with
  [`registerTranslationSlice`](../../packages/shared-lib/src/i18n/register-translation-slice.ts).

The helper waits for the Host's `initialized` event if the expose evaluates
early, then calls `addResourceBundle` with deep + overwrite. That lets a
hot-reloaded Remote replace its own keys without disturbing the Host's slice.

The expose file imports `@/i18n`, so registration is in the expose graph and
happens before the page renders:

```ts
// apps/tasks/src/exposed/tasks-page.tsx
import "@/i18n"
import "@/styles/remote.css"
import { TasksView } from "@/pages/tasks"
```

A Remote must **never call `i18n.init`**. The Host owns initialization, default
locale, persistence, and `languageChanged` wiring.

`vi` is typed as `typeof en`, so adding a key to one dictionary without the
other fails typecheck.

### Adding a string

| The string belongs to… | Edit                                          |
| ---------------------- | --------------------------------------------- |
| Tasks or Dashboard     | `apps/tasks/src/i18n/{en,vi}.ts`              |
| Users or Roles         | `apps/admin/src/i18n/{en,vi}.ts`              |
| Shell, auth, Profile   | `apps/host/src/utils/translations/{en,vi}.ts` |

## CSS: one palette, two layers

The Host owns the **values and the reset**:

- [`packages/ui/src/styles/globals.css`](../../packages/ui/src/styles/globals.css)
  declares `:root` / `.dark` token values, preflight, and the layer order:
  `theme, base, components, remote-utilities, utilities`.
- [`packages/ui/src/styles/theme.css`](../../packages/ui/src/styles/theme.css) is
  the **theme contract**: it maps variables like `--primary` to Tailwind names
  (`--color-primary`). It contains no palette values.

A Remote imports the contract, not the values:

```css
/* apps/tasks/src/styles/remote.css (same shape in admin) */
@import "@workspace/ui/theme.css";
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(remote-utilities);

@source "../**/*.{ts,tsx}";
@source "../../../../packages/ui/src/**/*.{ts,tsx}";
@source "../../../../packages/shared-lib/src/**/*.{ts,tsx}";
@source "../../../../packages/date-utils/src/**/*.{ts,tsx}";
@source "../../../../packages/api/src/**/*.{ts,tsx}";
```

Key rules:

- **No preflight, no token values.** A Remote must not reset the Host or ship a
  second palette. `bg-primary` resolves against the Host at runtime.
- **Utilities go in `remote-utilities`.** The Host orders that layer below its
  own `utilities`, so a Remote `.hidden` cannot beat a Host `md:block` on the
  sidebar.
- **`@source` includes shared packages.** The Remote renders `packages/ui` and
  `packages/shared-lib` components, so Tailwind must scan their class names too.
- **The expose imports the stylesheet**, so the federation preload helper
  associates it with the expose and waits for it before first paint.

## Why "before first paint" matters

If the stylesheet were only imported by the Remote's standalone `main.tsx`, the
Host could render the page before the CSS arrived — an unstyled flash. Putting
the import in the expose graph lets the Module Federation manifest associate the
CSS with the exposed module and preload it. This was an explicit spike
acceptance criterion; see
[`microfrontend-spike.md`](../microfrontend-spike.md).

## Adding a style

| The style is…                     | Edit                                                   |
| --------------------------------- | ------------------------------------------------------ |
| A new design token (value)        | `apps/host/src/styles` (Host release)                  |
| A token-to-Tailwind mapping       | `packages/ui/src/styles/theme.css`                     |
| A utility class used by a feature | the feature's TSX (Tailwind picks it up via `@source`) |
| A shared primitive's variant      | `packages/ui`                                          |
| Remote-specific utility CSS       | the Remote's `src/styles/remote.css`                   |

## Primary source

- [i18next getting started](https://www.i18next.com/overview/getting-started)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [ADR-0004](../adr/0004-client-side-i18n.md),
  [ADR-0009](../adr/0009-shadcn-vendoring-policy.md), and
  [ADR-0028](../adr/0028-route-level-microfrontends-module-federation.md)

## Next

[0010 — Testing and CI](./0010-testing-and-ci.md)

> Ask your teacher to show the built manifest's CSS association if you want to
> see the preload contract in the artifact.

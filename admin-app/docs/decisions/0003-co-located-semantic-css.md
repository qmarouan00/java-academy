# 0003. Co-located semantic CSS written with Tailwind @apply

- Status: accepted · Date: 2027-01-01 · Decided by: project owner

## Context
Long utility strings made the DOM hard to inspect and repeated the same patterns across screens.

## Decision
Every block and feature owns a CSS file next to its component. Class names are meaningful (BEM-lite, feature-prefixed);
Tailwind stays the engine through `@apply` and `@reference "../../app/globals.css"`.

## Consequences
- Inspecting the DOM shows what each element is (`reviews-table__message`, `panel__title`).
- Deleting a feature deletes its styles. Blocks carry their own styles wherever they are used.
- Slightly more files. One-off utilities are still allowed inside CSS, never as long strings in markup.
- Revisit when: a CSS-in-JS or CSS Modules need appears (e.g. style isolation between microfrontends).

## Amendment (2027-01-01): shadcn primitives are migrated too
- `src/components/ui/*` are owned code now: every primitive element carries a named class derived from its `data-slot`
  (`ui-card`, `ui-card-header`, `ui-button--variant-outline`, `ui-button--size-sm`…) with its styles in a co-located `<name>.css`.
- Those files put rules in `@layer components` **and start with `@layer theme, base, components, utilities;`**. Without that line,
  a primitive stylesheet loading before `globals.css` registers `components` before `base`, and Tailwind's reset wins
  (inputs lose borders, buttons lose styling). Screen/block CSS stays unlayered so it always overrides primitives.
- Allowed in markup besides semantic classes: Tailwind relation markers `group`, `group/name`, `peer`, `peer/name` (child selectors need them).
- Enforced by `npm run check:classes` (part of `npm run check`): fails on any raw utility in `className`, `cn()`, `cva()` or column `className`.
- Adding a shadcn component: `npx shadcn@latest add <name>`, then move its class strings into `<name>.css` the same way before committing.

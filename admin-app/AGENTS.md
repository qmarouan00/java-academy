# AGENTS.md — Learn Academy Admin console

Read `docs/STATE.md` first (where we are), then `README.md` (architecture). Keep this file short.

## Commands
- Dev: `npm run dev` (port 4455) · All checks: `npm run check` · New screen: `npm run new:feature -- <id> "<Title>"`

## Rules
- Imports go down only: `app -> shell -> features -> blocks -> core`. Enforced by `npm run check:boundaries`.
- Build screens from `src/blocks/` (catalogue: `docs/BLOCKS.md`). Recipe: `docs/ADDING-A-FEATURE.md`.
- Styling: no utility strings in markup. Each block/feature has a co-located CSS file with semantic classes written with `@apply`
  (start it with `@reference "../../app/globals.css";`). Mono font only for hashes / code.
- Global period/segments: declare `filters` in the FeatureDef and build API paths with `withFilters()` (core/filters.ts).
- Text: French and English (ADR 0005). No visible literal in `.tsx`: put it in the co-located `messages.ts` (`defineMessages({fr, en})`,
  read with `useMessages`). Shared names via `useLabels()`, dates/numbers via `core/format.ts`.
- Keep `docs/CHANGELOG.md` and `docs/STATE.md` current in the same change.
- A feature is `src/features/<id>/` and exposes ONLY `index.ts` (a `FeatureDef`). Register it in `features/registry.ts`.
- Read `process.env` only in `src/core/config.ts`. The admin token never reaches client JS (httpOnly cookie + `/api/proxy`).
- UI components: use the installed shadcn components in `src/components/ui/`. They are OWNED and migrated to named classes (ADR 0003 amendment):
  a newly added shadcn component must have its utility strings moved to its co-located CSS before it is committed (`npm run check:classes` enforces it). Need a new one?
  run `npx shadcn@latest add <name>` and read the generated file. Do NOT write shadcn components from memory:
  this is the `base-nova` (Base UI) style, so triggers use `render={...}`, Select takes `items`, Switch uses `onCheckedChange`.
- Types for API responses come from a REAL response (copy from the running API), never from memory.
- Never test against production. Use the sandbox API (`docs/STATE.md`). Never print or commit tokens.
- Unknown is a valid answer: if the API shape or behaviour is not verified, say so and ask.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Learn Academy — Admin console (Next.js + shadcn/ui)

Local-only console that replaces the old `admin/` dashboard (retired 2027-01-01, archived outside the repo).
It talks to the Academy API through a server-side proxy: the admin token lives in an **httpOnly cookie** and never
reaches browser JavaScript.

```bash
cp .env.example .env.local      # choose which API(s) the console can target
npm install
npm run serve                   # production build: the fast way to use it every day (http://localhost:4455)
npm run dev                     # development (slower: compiles on demand)
npm run check                   # typecheck + lint + architecture boundaries + class-name check
npm run new:feature -- invoices "Factures"
```

## Architecture (one rule: imports only go down)
```
src/app/         routes only (thin): /login, /[feature], /api/session, /api/proxy/...
src/shell/       the frame: sidebar, top bar, global filter bar, palette, warm-up (reads the registry)
src/features/    one folder per screen (index.ts + screen.tsx + <id>.css + types.ts); registry.ts lists them
src/blocks/      building blocks: Panel, StatCard, TimeSeries, DataTable, DetailSheet, Timeline… (docs/BLOCKS.md)
src/components/  ui/ = shadcn primitives, owned and migrated to named classes (ui-card, ui-button--size-sm…)
src/core/        config, api client, query cache, filters, formatters, labels, API types, FeatureDef contract
```
Docs: `docs/ARCHITECTURE.md` · `docs/BLOCKS.md` · `docs/ADDING-A-FEATURE.md` · `docs/decisions/` · `docs/CHANGELOG.md` · `docs/STATE.md`
- **Add a screen:** `npm run new:feature -- <id> "<Title>"` (creates the folder and adds one line to `features/registry.ts`).
- **Remove a screen:** delete `src/features/<id>/` and its line in `registry.ts`. Nothing else references it.
- `npm run check:boundaries` fails when a feature imports another feature's internals, the shell, or when `core` imports upward.
- **Components:** only add shadcn components with the official CLI (`npx shadcn@latest add <name>`); never write one from memory.
  This project uses the `base-nova` style (Base UI): triggers take a `render` prop, not `asChild`.

## Ux foundations
- **Layout by container, not viewport:** the content area is an `@container`; grids use `@4xl/main:` style variants or `auto-fit`, so
  columns follow the space they actually get. The sidebar snaps (no animated width), so text never re-wraps mid-animation.
- **Instant navigation:** `core/query.ts` is a shared stale-while-revalidate cache. After login the shell warms every visible screen's data
  (`FeatureDef.prefetch`) and code (`preload`); revisiting a screen paints immediately and revalidates in the background.
- **Kit:** `components/console/` has `DataTable` (sort, pagination, per-container column hiding), `DetailSheet` (row drawer), `StatCard`,
  `StatusBadge`, `ConfirmAction`. Filters live in the URL (`useUrlState`), so views are shareable and the command palette (Ctrl/Cmd K) can deep-link.

## Markup conventions (easy to inspect)
- Tailwind is the engine, but markup only carries meaningful class names (enforced by `npm run check:classes`) (`panel__title`, `reviews-message__text`, `data-table__cell--numeric`).
  Each block and feature owns a co-located CSS file written with `@apply` (ADR 0003).
- Use the element that says what it is: `<search>` for filter bars, `<form>` + `<fieldset>` for settings, `<ul>/<li>` for lists, `<article>` for a chat reply.
- Fonts: sans for everything. Mono only for true code-like values (IP hashes, inline code, key caps).
- Page width is capped by `.page-content` (74rem), which is also the named container (`@container/main`) that grids respond to.

## Security notes
- Targets come from `ADMIN_TARGETS` (server env, validated allow-list). No production URL is committed.
- The proxy only forwards `admin/*` paths, rejects cross-origin writes, and streams responses (AI assistant ready).
- Never point development at production. Use a sandbox copy of the API (see `docs/STATE.md`).

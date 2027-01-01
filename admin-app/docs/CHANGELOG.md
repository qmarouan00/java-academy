# Changelog — admin console

## 2027-01-01 · Round 5: French / English
- Whole console available in English and French (ADR 0005): every screen, block, the shell, the login page and the AI
  assistant's proposed actions. Switch from the user menu, the command palette or the login card; the choice is remembered.
- Dates, numbers, durations, relative times and period names follow the language. Feature titles/descriptions are bilingual.
- `npm run new:feature` now generates a `messages.ts`.
- Fixes: a hook called after an early return in the chat bubble, nested `<main>` landmarks, unlabeled "shared" page key,
  lint warnings (zero left).

## 2027-01-01 · Round 4.3
- shadcn primitives migrated: no raw Tailwind left anywhere in the DOM (verified on the live page). Named classes from `data-slot`,
  co-located CSS, explicit layer order (fixes a reset-wins bug caught by the pixel diff).
- `npm run check:classes` added to `npm run check`.
- Pixel-diff verification over 14 screens: identical except live data and the intended Santé change.
- Santé: compact server block (slim tiles, memory + CPU side by side, one-line storage).

## 2027-01-01 · Round 4.2
- Security no longer crashes on older API deploys (missing ipTags/ipLabels/suspiciousIps); every screen now renders inside a ScreenBoundary.
- Health: "Le serveur en un coup d'œil" (component status tiles, memory split, CPU load vs cores, storage).

## 2027-01-01 · Round 4.1
- Sidebar: brand mark aligned with the icon column when collapsed; labels clip instead of wrapping while the panel slides.

## 2027-01-01 · Round 4: building blocks, telemetry, full class migration
- Architecture documented (`docs/ARCHITECTURE.md`, ADRs 0001–0004, `docs/BLOCKS.md`, `docs/ADDING-A-FEATURE.md`).
- `src/blocks/`: Panel, StatGrid/StatCard (tweened numbers), TimeSeries (morphing charts), RankedBars, RowList, DataTable
  (column flags instead of utility classes), DetailSheet, Timeline, SettingList/SettingRow/Field, SearchField, Toolbar, Columns/Stack.
- Global filter bar (period presets + custom dates, country, page, visitor type), stored in the URL, carried by sidebar links;
  charts re-bucket by hour/day/month. Wired into overview, traffic, usage, users, reviews, security, audit.
- New screens: **En direct** (who is online), **Trafic** (replaces Supervision), **Santé** (endpoint latency matrix p50/p95/p99,
  process, storage, error log with stack traces), **Sécurité** (suspicious IPs, per-IP traffic, editable IP labels, IP blocking, auth events).
- Users: per-user activity timeline (requests, logins, reviews) in the drawer. Audit: source filter (console / AI).
- Full class migration: every screen, block, the shell and the login page use co-located semantic CSS; no utility strings in markup.
- Boundary check gains the `blocks/` layer rule; the feature scaffolder now creates a CSS file and a Panel-based screen (add → check → remove verified end to end).

## 2027-01-01 · Round 3
- Width cap, sidebar slide restored without content reflow, semantic classes start (`console.css`), alerts form,
  neutral chat bubbles, icon pass, no mono fonts in UI.

## 2027-01-01 · Round 2
- Container-query layout, snapping content, shared query cache + warm-up, command palette, DataTable, drawers, CSV.
- New screens: usage, alerts, system, assistant; blocked list; appearance & catalog.

## 2027-01-01 · Round 1
- Next.js 16 + shadcn scaffold, auth proxy, overview/monitoring/users/reviews/controls/audit, feature registry.

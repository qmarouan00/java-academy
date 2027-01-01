# 0002. One global filter in the top bar, stored in the URL

- Status: accepted · Date: 2027-01-01 · Decided by: project owner

## Context
The old admin had a global date/country/page/user-type filter driving every chart. The API endpoints `analytics`,
`traffic`, `features`, `ai-usage`, `security` accept `from`, `to` (and some `country`, `page`, `userType`).

## Options
1. Global filter in the shell (chosen). 2. Per-screen filters (re-pick the range on each screen).

## Decision
`core/filters.ts` owns the filter model (presets + custom range + segments) and reads/writes the URL. Features opt in via
`FeatureDef.filters`. Paths are built with `withFilters()`, so the query cache keys include the filters.

## Consequences
- Shareable URLs, back/forward works, one place to change presets.
- Screens without date semantics ignore the filter (the bar hides itself).
- Revisit when: a screen needs two independent ranges (comparison mode).

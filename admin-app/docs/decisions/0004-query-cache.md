# 0004. A tiny shared query cache instead of a data library

- Status: accepted · Date: 2027-01-01

## Context
Screens re-fetched on every visit and identical endpoints were requested by several panels.

## Options
1. TanStack Query / SWR (new dependency). 2. A 150-line cache in `core/query.ts` (chosen).

## Decision
`useQuery(path)` with stale-while-revalidate, request de-duplication, visibility-aware polling, `prefetchQuery`,
`invalidateQueries(prefix)`. Zero dependencies; the needs are simple (GET + revalidate).

## Consequences
- Instant revisits; warm-up after login.
- No mutation helpers / optimistic updates out of the box. Revisit when: we need pagination cursors, optimistic UI or
  offline support (then adopt TanStack Query behind the same `useApi` signature).

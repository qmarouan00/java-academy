# 0001. Screens are features registered in one list

- Status: accepted · Date: 2027-01-01

## Context
The old admin was one 1,400-line HTML file and a 134 KB script: every change touched shared files.

## Decision
Each screen is a folder under `src/features/<id>/` exposing one `FeatureDef` from `index.ts`, listed in `features/registry.ts`.
The shell builds routing, sidebar, permissions, command palette entries and data warm-up from the registry.

## Consequences
- Add/remove a screen = folder + one line. `npm run new:feature` scaffolds it.
- Features cannot import each other's internals (boundary check). Shared code must move to `blocks/` or `core/`.
- Revisit when: screens need nested routes of their own (then a feature may own a route group).

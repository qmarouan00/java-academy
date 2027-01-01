# Recipe — add, change or remove a screen

## Add
1. `npm run new:feature -- invoices "Factures"` → creates `src/features/invoices/{index.ts,screen.tsx,messages.ts,invoices.css,types.ts}` and registers it.
2. In `index.ts`: pick a lucide icon, write the description, and decide:
   - `filters: ["date", …]` if the screen should follow the global period (then build paths with `withFilters`).
   - `permission: "…"` if a role must not see it (the API still enforces access).
   - `prefetch: ["admin/…"]` to warm its data after login.
3. In `types.ts`: paste the shape of a **real** API response (run the endpoint against the sandbox). Never write it from memory.
4. In `screen.tsx`: compose blocks (`docs/BLOCKS.md`). Put any styling in `invoices.css` under `.invoices-*` classes.
   Every visible string goes in `messages.ts` (`fr` and `en`, same keys) and is read with `const m = useMessages(messages)`.
   Course/page names and other shared vocabularies come from `useLabels()` (ADR 0005).
5. `npm run check` (types, lint, architecture) and look at it in the browser, light and dark, wide and narrow.
6. Add a line to `docs/CHANGELOG.md`.

## Change
Edit inside the feature folder. If you need something another screen also needs, promote it to `src/blocks/` (UI) or `src/core/` (logic).
The boundary check refuses imports from another feature's internals.

## Remove
Delete `src/features/<id>/` and its line in `src/features/registry.ts`. Run `npm run check`. Nothing else references it.

## New building block
Create `src/blocks/<name>.tsx` + `<name>.css` (start the CSS with `@reference "../app/globals.css";`), document it in `docs/BLOCKS.md`.
A block may import `core/`, `components/ui/` and other blocks only.

## New shadcn primitive
`npx shadcn@latest add <name>` and read the generated file before using it (this project uses the Base UI flavour: `render` prop, `items` on Select).

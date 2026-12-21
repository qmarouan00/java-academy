# Agent Handoff — Java Academy (Unslop & Frictionless Learning Overhaul)

> **Purpose:** This folder contains the exact architectural plan, file map, and step-by-step execution specs for another coding agent to transform **Java Academy** into a calm, low-friction, interactive desktop & web learning workbench.
>
> Built on the **Unslop** design methodology by Damir Sokolovsky ([@heydamir](https://x.com/heydamir), CC BY 4.0) combined with cognitive-load reduction principles for interactive coding platforms.

## Execution Order

Work through these specs **strictly in order**:

1. **[01-unslop-ui-friction-plan.md](./01-unslop-ui-friction-plan.md)**
   Reduce first-impression friction (Beginner vs Full IDE profile, quiet chrome, 4px spacing grid, keyboard-first flow).
2. **[02-content-architecture-plan.md](./02-content-architecture-plan.md)**
   Replace walls of text with structured, interactive learning primitives (`:::tldr`, `:::compare`, `:::quiz`, `:::steps`), tabbed deep-dives, and scaffolded `// TODO` exercises.
3. **[03-file-map-and-checklist.md](./03-file-map-and-checklist.md)**
   Exact file map, non-negotiable invariants (so all 73 Java examples stay passing), verification commands, and final visual QA checklist.

## Golden Rules Before Editing

- **Never break the 73 runnable examples:** Do not alter `code` or `expected` inside `data/chapter*.js` unless you re-run `node scripts/validate.js` and verify 73/73 pass.
- **Keep zero npm runtime dependencies:** The web app (`index.html`, `css/`, `js/`, `data/`, `server.js`) uses plain vanilla JS/CSS with zero build step.
- **Sync desktop after every web change:** Run `node desktop/scripts/sync-web.mjs` so the Tauri v2 desktop app (`desktop/dist/`) stays identical to the web app.
- **Verify with real renders:** Always inspect desktop dark, desktop light, and mobile screenshots after UI changes.

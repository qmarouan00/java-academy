# 03 — File Map, Verification & Acceptance Checklist

## Exact File Map

| File | Responsibility | Planned Changes |
|---|---|---|
| `index.html` | App shell, topbar, modals | Keep 5-zone topbar; add `Mode Simple / Mode IDE` toggle in Settings modal |
| `css/styles.css` | All themes, layout, components, responsive rules | Add `[data-ide-mode="simple"]` rules, 4px spacing audit, `.topic-tldr`, `.compare-grid`, `.steps-flow`, `.quiz-card`, `.deep-tabs` |
| `js/state.js` | Default state, `localStorage` persistence | Add `ideMode: false`, persist in `saveState()` / `loadState()` |
| `js/app.js` | Startup, theme, workspace mode, shortcuts | Add `JA.setIdeMode(enabled)` and bind Settings toggle |
| `js/markdown.js` | Custom Markdown + callout renderer | Add `:::tldr`, `:::compare`, `:::steps`, `:::quiz` directive parsers + HTML renderers |
| `js/course.js` | Sidebar, Focus Mode, topic rendering, events | Add tabbed `Approfondir` (`Comprendre` / `Code` / `Examen & Pièges`), interactive `:::quiz` click handler |
| `js/playground.js` | Editor tabs, explorer, console, error hints | Human-readable error summary first in Simple Mode (fold raw `javac`/JVM trace into `<details>`); optional `starterCode` exercise toggle |
| `data/chapter1.js` … `chapter10.js` | 10 chapters, 73 topics, 73 runnable examples | Rewrite `L'essentiel` to ≤15 words/bullet, add `:::tldr`, `:::compare`/`:::steps`, and 1 `:::quiz` per topic |
| `desktop/scripts/sync-web.mjs` | Syncs web assets to `desktop/dist/` | Run after every web change before building Tauri |
| `desktop/src-tauri/` | Tauri v2 Rust desktop wrapper (`.AppImage` & `.exe`) | No Rust changes needed unless adding native desktop menus |

---

## Verification Commands (Run After Every Milestone)

```bash
# 1. Syntax check all JS modules
node -c js/state.js && node -c js/markdown.js && node -c js/course.js && node -c js/playground.js && node -c js/execution.js && node -c js/app.js

# 2. Structural QA (checks 10 chapters, 73 topics, balanced ::: blocks, valid HTML)
node scripts/qa.js

# 3. Compile & run ALL 73 Java examples against expected output (requires JDK 17+)
node scripts/validate.js

# 4. Local API integration tests
npm run test:api

# 5. Sync web assets into Tauri desktop dist
node desktop/scripts/sync-web.mjs
```

---

## Final Acceptance Checklist (Unslop + Frictionless Learning)

- [ ] **First impression:** Opening the app in Mode Simple shows only the calm lesson on the left and a clean `Main.java` + `Exécuter` on the right (no file tree, no open console, no status bar clutter).
- [ ] **Isolation:** `Cours | Scindé | Studio` switches smoothly between reading-only, split, and coding-only; clicking `Exécuter` on an example auto-opens the Studio and console.
- [ ] **Structured content:** Every updated topic has a 1-sentence `:::tldr`, concise `L'essentiel` bullets (≤15 words), visual `:::compare` or `:::steps` where appropriate, tabbed `Approfondir`, and 1 working interactive `:::quiz`.
- [ ] **Unslop craft:** 4px spacing grid, nested radii, quiet graphite/paper neutrals, off-white/charcoal primary `Exécuter` button, single accent reserved for active selection/indicators, zero exclamation marks, zero trailing periods on short UI strings, zero emoji in chrome, `cubic-bezier(0.22, 1, 0.36, 1)` motion.
- [ ] **Integrity:** `node scripts/qa.js` passes, `node scripts/validate.js` passes 73/73, and `desktop/dist/` is synced.

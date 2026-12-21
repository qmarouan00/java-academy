# 01 — Unslop & UI Friction Reduction Plan

## Design Direction (Unslop)

- **Product:** A calm desktop Java study workbench for university CS students to read structured micro-lessons and run local JDK code side by side.
- **Character:** Calm, exact, scholarly.
- **World:** Technical notebook and compiler bench (graphite neutrals on dark, warm paper on light, quiet hairlines).
- **Moments:** The syntax-highlighted Java editor + live execution console (`Conforme à l'attendu`) on the right, and crisp interactive diagrams / micro-quizzes on the left.
- **Signature:** Crisp monospace keycaps (`⌘K`, `Ctrl+⏎`, `/`) and `tabular-nums` counters aligned cleanly across the chrome.

---

## Core Friction Problem to Solve

Even after hiding the explorer and console by default, a beginner opening the app still sees IDE concepts (`DatabaseUtils.java`, `stdin`, `Ln 1, Col 1`, `2 fichiers`, `IBM Plex Mono · 13px`, `Reset`, `Maximize`) before writing a single line of Java.

### Solution: Progressive Experience Mode (`mode: 'simple' | 'ide'`)

Add a single persisted toggle `JA.state.ideMode` (default `false` = **Mode Simple**, `true` = **Mode IDE**) inside the Settings / Affichage menu:

| Element | Mode Simple (Default for Ch 1–3 / First Launch) | Mode IDE (Auto-suggested on Ch 4+ or toggled) |
|---|---|---|
| **Project Explorer** | Hidden (`display: none`) | Available via toggle (`Ctrl+E`) |
| **Default starter project** | Single file `Main.java` (clean 8-line Hello World) | Multi-file `src/Main.java` + `DatabaseUtils.java` |
| **Studio toolbar** | Only file name + **`Exécuter`** | Explorer toggle, multi-tabs, Reset, Maximize, Run |
| **Studio status bar** | Hidden (only a tiny green dot next to `Exécuter`) | Full bar (`Serveur local · javac`, `Ln/Col`, font) |
| **Console** | Collapsed until `Exécuter` is clicked; shows clean result + plain-French error hint first, raw stderr behind `<details>` | Full console with `stdin`, `Copier`, `Effacer`, `Éditeur` |

---

## Exact Implementation Tasks

### Task 1.1 — Add `ideMode` to State
- **File:** `js/state.js`
- Add `ideMode: false` to `JA.state`, `JA.saveState()`, and `JA.loadState()`.
- Expose `JA.setIdeMode(enabled)` in `js/app.js` that sets `document.getElementById('app').dataset.ideMode = enabled ? 'ide' : 'simple'`.
- Auto-upgrade hint: when loading any multi-file example (`ex.extraFiles?.length > 0`), show a quiet toast `"Projet multi-fichiers ouvert"` and reveal the tabs automatically without overwhelming single-file lessons.

### Task 1.2 — Apply Unslop Chrome & Spacing Polish
- **File:** `css/styles.css`
- Enforce strict **4px spacing grid** across `.topbar`, `.sidebar`, `.lesson`, `.playground-pane`, and `.console-pane` (replace any stray `6px`, `10px`, `11px`, `14px` paddings/gaps with `4, 8, 12, 16, 20, 24`).
- Enforce **nested radius math** (`inner = outer - padding`, minimum `4px`):
  - Keycaps & small badges: `4px`
  - Buttons, inputs, tabs: `8px`
  - Cards & callouts: `12px`
  - Modals & popovers: `16px`
- Keep **one easing curve** everywhere: `cubic-bezier(0.22, 1, 0.36, 1)` (150ms hover/toggle, 200ms menus, 280ms drawers). Never animate `width`, `height`, `top`, or `left`.
- Ensure **human-readable error summary first** in `js/playground.js`: when `javac` or `java` fails, display the pedagogical French hint card *above* the raw compiler/stack trace, and fold the raw trace into a collapsed `<details>Détail technique (javac / JVM)</details>` in Simple Mode.

### Task 1.3 — Clean Topbar & First-Screen Composition
- **File:** `index.html`, `css/styles.css`
- Keep topbar to **5 calm zones**:
  1. Sidebar toggle + `Java Academy`
  2. `Cours | Scindé | Studio` segmented switch
  3. Compact search input (`/`)
  4. Quiet `0/73` tabular progress counter
  5. Single Appearance/Settings trigger (or Palette + Theme + Settings with uniform `16px`, `stroke-width: 1.5` icons)
- Verify there are **zero** exclamation marks, **zero** trailing periods on short labels/buttons, **zero** uppercase tracked labels, and **zero** emoji in UI chrome.

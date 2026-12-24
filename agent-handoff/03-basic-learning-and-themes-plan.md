# 03 — Basic Learning Simplification, Unslop & Theme Plan

> This document is the working brief for the next agent. It complements
> `01-unslop-ui-friction-plan.md` and `02-content-architecture-plan.md`
> (both still valid for their detailed tasks). Where this file gives a newer
> decision or a more specific rule, **this file wins**.
>
> Tools used to produce it: **Impeccable** (`impeccable context`, incumbent
> system preserved) and **unslop** by Damir Sokolovsky
> (https://github.com/heydamir/unslop, CC BY 4.0 — credit kept here).

---

## 1. Design direction (unslop)

- **Product**: a calm Java study workbench for Licence S5 students (FST
  Tétouan) who need to revise exam topics and run short JDK examples.
- **Character**: calm, exact, a little warm.
- **World**: a technical notebook on a compiler bench — graphite ink on dark,
  paper on light, quiet hairlines, no decorative chrome.
- **Moments**: (1) the syntax-highlighted editor + live `javac` result with
  `Conforme à l'attendu`; (2) crisp ASCII diagrams, compact comparison tables
  and a one-question recall check inside each micro-lesson.
- **Signature**: small monospace keycaps (`Ctrl+K`, `Ctrl+↵`, `/`) and
  `tabular-nums` counters aligned across sidebar, topbar and status bar.

**Rule for all work**: keep the chrome quiet and put richness into the lesson
content and the run-result moment. No purple/blue gradients on surfaces, no
glows, no emoji in chrome, no exclamation marks, no greeting headlines, no
uppercase tracked labels, no decorative icons, no looping animation.

---

## 2. Audit — what still causes friction for a beginner

Current branch: `master` after `befa68a` (`feat/i18n-ar-en` points at the same
commit). The app already has a Cours / Scindé / Studio switch, focus mode,
revision mode, command palette, 4 code fonts and a resizable IDE workbench.
That is a strong base, but a first-time student still meets too many IDE
concepts before writing one line of Java:

1. **Default workspace is `Scindé` + multi-file demo** (`src/Main.java` +
   `src/DatabaseUtils.java`, `DatabaseUtils.repeter`, stdin prompt). A student
   on chapter 1 sees packages, a second file, `stdin`, `Ln 1, Col 1`,
   `2 fichiers` and a font indicator before understanding `main`.
2. **Too many parallel controls**: theme dropdown (20 palettes), font popover
   (4 fonts + 4 sizes), sidebar filters (3), focus/revision
   toggles, revision mode, command palette, explorer actions, project menu.
   Many are useful only after chapter 3.
3. **Console exposes raw compiler traces first** instead of a plain-French
   sentence explaining the error, with technical detail folded below.
4. **Lesson reading is still a linear dump**: `L'essentiel` bullets run 25–40
   words, `Approfondir le sujet` stacks definitions, diagrams, tables, traps
   and exam notes in one vertical scroll with no active recall.
5. **Statusbar and console vocabulary** is IDE-native (`stdin`, `javac`,
   `Ln/Col`, `fichiers`) rather than learner-native, unless the user opts into
   IDE mode.
6. **Themes**: done on branch `feat/new-themes` (not merged into `master`):
   **20 palettes** — 10 dark (`Obsidian`, `Roast`, `Forest`, `Midnight`,
   `Dusk`, `Carbon`, `Solar`, `Wine`, `Lagoon`, `Ember`) and 10 light
   (`Daylight`, `Cahier`, `Sage`, `Mist`, `Blush`, `Chalk`, `Honey`, `Lilac`,
   `Coral`, `Orchid`). They live in the compact appearance popover opened by
   the palette icon (`#btn-palette` → `#palette-popover` → `#theme-menu`):
   each appears as a compact 2-column row with a 3-color swatch strip, above
   the code font and size controls. The sun/moon button (`#btn-theme`) is a
   quick dark/light toggle.

---

## 3. New themes — already implemented on `feat/new-themes`

Branch: `feat/new-themes` (created from `master`, **do not merge into master**
until reviewed). Commit contains:

| File | Change |
|---|---|
| `js/state.js` | `JA.PALETTES` has 20 entries: 10 dark (`obsidian` … `ember`) and 10 light (`daylight` … `orchid`). |
| `index.html` | `#btn-palette` opens `#palette-popover` containing `#theme-menu` (compact 2-column theme rows with 3-color swatches) plus code font and size controls; `#btn-theme` toggles dark/light directly. |
| `js/app.js` | Theme menu toggles/closes on selection, outside click and Escape; opening one popover closes the other. |
| `css/styles.css` | 20 `[data-palette="…"]` token blocks (same variables as existing themes, quiet neutrals + one accent, no gradients/glows), plus `.theme-grid` card and `.font-popover` styles. |
| `README.md` | Palette list and dropdown description updated to 20. |

Palette intent:
- **Midnight** (dark): deep ink-blue study night, teal accent `#58c4d8`, solid `#0e7490`.
- **Dusk** (dark): quiet aubergine charcoal, dusty rose accent `#e28ba6`, solid `#a84363`.
- **Sage** (light): soft green-paper, deep forest accent `#2f6f4f`.
- **Mist** (light): cool mist paper, deep teal accent `#0e6b73`.

If a later branch merges `feat/new-themes`, keep the same CSS structure. Do
not edit `desktop/dist/` by hand: run `node desktop/scripts/sync-web.mjs` when
syncing the desktop bundle.

---

## 4. Basic-learning simplification — exact tasks

### Task 4.1 — Progressive "Mode Élève" (default) vs "Mode Atelier"
**Files**: `js/state.js`, `index.html`, `js/app.js`, `css/styles.css`.

- Add persisted `learningMode: 'simple' | 'ide'`, default `'simple'`.
  Validate in `loadState()` and persist in `saveState()`.
- `app.dataset.learningMode = 'simple' | 'ide'` (set in `app.js` on boot and
  on change, expose `JA.setLearningMode(mode)`).
- Simple mode behavior:
  - Default workspace is `course` on first launch; `split` opens after the
    first topic is marked done or when the student clicks `Exécuter`.
  - Explorer, package folders, `stdin` panel, font/status details, console
    clear/copy tools stay hidden until needed.
  - Starter project is one file `src/Main.java` (8-line Hello World +
    `Scanner` one-liner optional), not the two-file `DatabaseUtils` demo.
    Keep the multi-file default for `ide` mode.
  - Toolbar shows only file name + `Exécuter`; after first successful run show
    `Console` and `Copier`.
  - Status bar hidden; replace with one quiet status line under the editor:
    `Prêt` / `Exécution…` / `Conforme à l'attendu` / `Erreur de compilation`.
- IDE mode keeps today’s full workbench unchanged.
- Offer a single quiet switch in the palette popover: `Mode Atelier (IDE)`
  and in `Ctrl+K` commands; never block the user with a modal.
- Acceptance: a fresh `localStorage` opens chapter 1 in simple mode, one file,
  one primary button `Exécuter`, zero explorer/stdin/Ln-Col visible; IDE mode
  restores the full UI; both survive reload.

### Task 4.2 — Plain-French errors first, technical trace folded
**File**: `js/playground.js`.

- When `javac` or `java` fails, render the pedagogical hint card (already
  present) **above** the raw output, and wrap the raw `compileOutput`/`stderr`
  in a native `<details><summary>Détail technique (javac / JVM)</summary>…</details>`
  in simple mode; keep it open by default in IDE mode.
- Rewrite the top hint lines so they name the exact fix in one sentence:
  - missing `;` → “Il manque un point-virgule à la ligne N.”
  - class name/filename mismatch → “Le fichier doit s'appeler `Nom.java`…”
  - `Scanner` with empty stdin → “Ce programme attend une saisie : ouvrez
    Entrée et écrivez une valeur par ligne.”
- Acceptance: running a deliberately broken snippet in simple mode shows one
  French sentence and a folded technical block; IDE mode shows raw output.

### Task 4.3 — Calm chrome pass (unslop spacing, type, icons, copy)
**Files**: `css/styles.css`, `index.html`.

- Enforce a 4px spacing grid for topbar, sidebar, lesson and studio; remove
  one-off paddings/gaps (`6px`, `10px`, `11px`, `13px`, `14px` where not a
  border). Rows 32–36px tall in sidebar, 8px label-to-item gap.
- Enforce radius scale: keycaps/badges 4px, buttons/inputs/tabs 8px, cards 12px,
  popovers/modals 16px. Nested radius = outer − padding (min 4px).
- One easing token already exists (`--ease-out`); transition only color,
  background, border-color, opacity, transform (150/200/280ms). Never animate
  width/height/top/left; remove any `transition: all`.
- Icons: one 16px stroke 1.5 set (existing inline SVGs), same color as text
  role, fixed 8px gap to label. Remove icons that add nothing.
- Copy rules: no `!`, no trailing period on short labels/buttons, no uppercase
  tracked labels, no emoji in chrome, sentence case for labels.
- Topbar keeps 5 zones: menu + brand · workspace switch · search · progress ·
  appearance/settings. Nothing else.
- Acceptance: visual review at 1440×900 and 390×844; no horizontal overflow;
  focus rings visible on every interactive control.

### Task 4.4 — Sidebar and onboarding trim
**Files**: `js/course.js`, `js/state.js`, `css/styles.css`.

- In simple mode hide the `À faire` / `TD & Exam` filter tabs behind a small
  `Filtrer` popover, or keep only `Tous` + `TD & Exam` (two controls max).
- Show pillar progress only as one thin bar, not label + count + progress for
  three pillars at once; collapse the pillar header when its chapters are
  closed.
- Keep the dismissible “Comment apprendre” banner but limit it to 3 steps and
  1 line each: Lire l'essentiel → Tester l'exemple → Vérifier avec le quiz.
- Acceptance: sidebar at 1440×900 shows at most 2 controls above the chapter
  list and 1 line of stats below.

---

## 5. Content polish — new learning primitives

> The detailed primitive spec is in `02-content-architecture-plan.md`
> (`:::tldr`, `:::compare`, `:::steps`, `:::quiz`, tabbed deep-dive and
> `starterCode` exercises). Implement them in this order: markdown renderer →
> course UI → data rewrite for chapters 1–3 → validate → chapters 4–10.

### Task 5.1 — Markdown directives
**File**: `js/markdown.js` (and `scripts/qa.js` to keep fence balance checks).

Implement and render:
- `:::tldr` → `<p class="topic-tldr">` (max 18 words, no box, 15px, text color).
- `:::compare A | B` followed by `left | right` rows → 2-column `.compare-grid`
  that collapses to 1 column under 640px.
- `:::steps` followed by `action | result` lines → numbered flow `.steps-flow`
  with mono `01/02/03`, stacks on mobile.
- `:::quiz Question` followed by `- [ ]` / `- [x]` options, then
  `> Explication : …` → radio-like buttons, immediate correct/wrong state
  using `--green` / `--red`, reveal explanation, no persistence required
  (session only is fine).

Existing `:::exam`, `:::piege`, `:::astuce`, `:::diagram`, code fences and
tables must keep working; `splitEssential()` must not split inside a directive.

### Task 5.2 — Tabbed deep-dive
**File**: `js/course.js`.

- When `parts.hasDeep` is true, split `deepMd` into up to 3 semantic groups:
  `Comprendre` (prose, `:::diagram`, `:::compare`, `:::steps`),
  `Code` (non-runnable code blocks), `Examen & pièges` (`:::exam`, `:::piege`).
- Render tabs only when >1 group has content; one group renders directly.
- Keep the existing `Approfondir le sujet` toggle and revision mode behavior.
- On topic change reset to `Comprendre`; remember the active tab only within
  the current topic.

### Task 5.3 — Starter exercises for TD / exam checkpoints
**Files**: `data/chapter*.js`, `js/course.js`, `js/playground.js`.

- Add optional `starterCode` to checkpoint examples (`chN-td-examen`), with
  `// TODO` placeholders for the 3–5 key lines, and an `expected` output.
- Example card shows `Essayer (Exercice)` (loads `starterCode`) next to
  `Solution` (loads full `code`).
- Never touch `examples[].code` or `expected` on regular topics.

### Task 5.4 — Content rewrite rules (chapters 1 → 10)
**Files**: `data/chapter1.js` … `data/chapter10.js`.

Apply in order, starting with chapters 1–3 as the template:
1. Every topic gets exactly one `:::tldr` directly after the title and one
   `:::quiz` at the end of `L'essentiel` (before the first `##`).
2. `L'essentiel` bullets ≤ 15 words, format `**Terme** : définition courte.`
   Move extra detail, source refs and parentheticals to the deep-dive.
3. Remove metadata clutter from body text (`(CH10 slides 12–24)`,
   `(TD5 V3 — FS Tétouan)`); keep source tags only in chapter metadata.
4. No em dashes ` — ` in prose; use `:` or `.`.
5. Convert the most common binary comparisons to `:::compare` and ordered
   pipelines to `:::steps` (batch 1: WORA, C/C++ vs Java, JDK/JRE/JVM, stack vs
   heap, abstract class vs interface, `String` vs `StringBuilder`, `List`/`Set`/
   `Map`, `Statement` vs `PreparedStatement`, MVC flow, Swing vs JavaFX).
6. Keep all existing executable examples and outputs byte-identical unless
   re-validated with `node scripts/validate.js`.

Acceptance for content: `node scripts/qa.js` passes, `node scripts/validate.js`
passes (73 examples), each of the 73 topics has 1 `:::tldr` and 1 `:::quiz`,
and mobile 390px has no horizontal scroll inside lesson or tables.

---

## 6. File ownership map (for the next agent)

| Area | Files |
|---|---|
| State, persistence, palettes | `js/state.js` |
| Shell markup, popovers, modals | `index.html` |
| Theme tokens, spacing, layout, responsive | `css/styles.css` |
| Boot, shortcuts, palette logic, resizer | `js/app.js` |
| Lesson rendering, sidebar, tabs, quiz handler | `js/course.js` |
| Markdown directives and sanitising | `js/markdown.js` |
| Editor options / typography | `js/editor.js` |
| Run, errors, starter exercises, console | `js/playground.js` |
| Execution fallback chain | `js/execution.js` |
| Course content | `data/chapter1.js` … `data/chapter10.js` |
| Structural QA / example validation | `scripts/qa.js`, `scripts/validate.js` |
| Screenshots & README | `assets/preview-*.png`, `README.md` |
| Desktop bundle (generated) | `desktop/dist/` via `node desktop/scripts/sync-web.mjs` |

---

## 7. Verification commands

```bash
node scripts/qa.js           # structure: 10 chapters, 73 topics, balanced fences
node scripts/validate.js     # compile + run all 73 examples with local JDK
npm run test:api             # /api/run integration (multi-file, limits, security)
node server.js               # http://127.0.0.1:3000 (README default port: check server.js)
# Visual check: chromium headless / Playwright at 1440×900 + 390×844,
# screenshots into assets/preview-dark.png, preview-light.png, preview-mobile.png
```

Current screenshots in `assets/` are older than the new themes; regenerate
them after merging/continuing UI work, one dark (Obsidian or Midnight), one
light (Daylight or Sage), one mobile Studio.

---

## 8. Suggested branch / commit sequence

1. `feat/new-themes` — already done (4 palettes, README update). Do **not**
   merge to `master` without review.
2. `feat/simple-learning-mode` — Task 4.1 + 4.2 + 4.4.
3. `feat/lesson-primitives` — Task 5.1 + 5.2 + 5.3.
4. `feat/content-pass-ch1-3` then `feat/content-pass-ch4-10` — Task 5.4.
5. `feat/calm-chrome-pass` — Task 4.3 + screenshot refresh.

Keep commits scoped to one task, run `node scripts/qa.js` and
`node scripts/validate.js` before each commit, and never merge into `master`
automatically.

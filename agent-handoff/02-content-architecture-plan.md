# 02 — Structured Lesson Content Architecture Plan

## The Problem with Current Lessons

Even with Focus Mode (`1 sujet à la fois`), many topics in `data/chapter1.js` – `data/chapter10.js` still read like textbook notes dumped into Markdown:
- Long `L'essentiel` bullets (25–40 words each with nested parentheses).
- `Approfondir le sujet` dumps 3–5 unrelated sections (diagrams, tables, code, exam traps) into one long vertical scroll.
- Zero active recall (the student only reads passively instead of testing their understanding).

---

## New Learning Primitives to Build

### 1. New Markdown Directives in `js/markdown.js`

Add 4 structured block directives (same `:::type ... :::` syntax already used by `:::diagram`, `:::exam`, `:::piege`, so `scripts/qa.js` fence-balancing stays compatible!):

#### A. `:::tldr` — 1-Sentence Mental Model
Pinned directly under the topic title as a calm, high-contrast lead sentence (max 18 words).
```markdown
:::tldr
Java compile votre code une fois en bytecode (.class), exécuté partout par la JVM.
:::
```
- **Render:** `<p class="topic-tldr">...</p>` (no box border, `15px`, `color: var(--text)`, clean bottom margin `16px`).

#### B. `:::compare` — 2-Column Visual Comparison
Replaces dense comparison prose/tables for binary concepts (e.g. `C/C++ vs Java`, `Stack vs Heap`, `Abstract class vs Interface`, `Statement vs PreparedStatement`).
```markdown
:::compare C / C++ | Java
Code machine natif par OS | Bytecode portable via JVM
Mémoire manuelle (malloc/free) | Garbage Collector automatique
Pointeurs explicites | Références sécurisées
:::
```
- **Render:** Clean 2-column CSS grid (`.compare-grid`) with subtle header labels and aligned rows — stacks to 1 column cleanly on mobile.

#### C. `:::steps` — Numbered Flow / Pipeline
Replaces long numbered paragraphs (like WORA steps, JDBC 5-step flow, MVC request lifecycle).
```markdown
:::steps
Écrire `Main.java` | Code source lisible par l'humain
Compiler avec `javac` | Produit le bytecode `Main.class`
Exécuter avec `java` | La JVM traduit en code machine (JIT)
:::
```
- **Render:** Horizontal stepper on desktop / vertical timeline on mobile (`.steps-flow`), with monospace step numbers `01`, `02`, `03`.

#### D. `:::quiz` — Interactive 1-Question Micro-Check (Active Recall)
Breaks passive reading at the end of every topic!
```markdown
:::quiz Pourquoi Java est-il portable (WORA) ?
- [ ] Le code source est interprété ligne par ligne sans compilation
- [x] `javac` produit un bytecode `.class` exécuté par la JVM de chaque OS
- [ ] Le compilateur génère un `.exe` compatible Linux et macOS
> Explication : Seul le bytecode `.class` est universel ; chaque OS utilise sa propre JVM.
:::
```
- **Render:** Interactive radio buttons in `js/markdown.js` + delegated click handler in `js/course.js`:
  - Clicking an option immediately highlights right (`--green`) / wrong (`--red`), reveals the 1-line `Explication`, and optionally marks the topic ready to complete.

---

### 2. Tabbed Deep-Dive (`Comprendre` · `Code` · `Examen & Pièges`)

In `js/course.js`, upgrade the `Approfondir le sujet` panel so instead of dumping all deep-dive sections vertically:
- Parse `parts.deepMd` into up to 3 semantic tabs:
  1. **`Comprendre`** (explanations, `:::diagram`, `:::compare`, `:::steps`)
  2. **`Syntaxe & Code`** (non-runnable reference snippets like SQL/JDBC/Swing/JavaFX)
  3. **`Examen & Pièges`** (all `:::exam` and `:::piege` callouts automatically grouped into one dedicated exam-prep tab!)
- Only render tabs that have content; if a topic only has 1 group, render it directly without tabs.

---

### 3. Scaffolded "Mode Exercice" (`// TODO`) in `js/playground.js`

For `chN-td-examen` checkpoint examples (and optionally any example with `starterCode` defined):
- Add an optional `starterCode` field on examples in `data/chapter*.js` containing the skeleton with `// TODO` comments.
- In the example card, show **`Essayer (Exercice)`** alongside **`Solution`** — preventing passive copy-pasting and letting students write the key 3–5 lines themselves before checking `Conforme à l'attendu`.

---

## Content Polishing Rules for `data/chapter1.js` – `data/chapter10.js`

Apply chapter by chapter (starting with `chapter1.js` → `chapter3.js` first as the template, then `chapter4.js` → `chapter10.js`):

1. **Max 15 words per `L'essentiel` bullet.** Move extra details into `Approfondir`.
2. **Bold lead-in + short definition:** `- **JVM** : exécute le bytecode .class sur chaque OS.`
3. **Zero parenthetical metadata clutter** in main prose (remove `(CH10 slides 12–24)`, `(module IIDL S5 : JDK récent 21/27)`, `(TD5 V3 — FS Tétouan)` from body text; keep source tags only in chapter metadata if needed).
4. **Zero ` — ` em-dashes** in prose (already cleaned once; keep clean on all new/edited text).
5. **1 `:::tldr` + 1 `:::quiz` per topic** across all 73 topics.
6. **Never modify `examples[].code` or `examples[].expected`** unless verified with `node scripts/validate.js`.

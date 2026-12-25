# UI/UX Audit Report

- **Date:** 2026-12-24
- **Branch:** `chore/ui-audit-and-landing-branch`
- **Tooling:** Headless Chrome DevTools Protocol (`HeadlessChrome/160.0.8195.19`) via `scripts/ui-audit.js` + `scripts/landing-check.js` + static CSS token extraction (`css/styles.css`) + `npm run check` (`scripts/validate.js`).
- **Matrix:** 6 viewports (`360×740`, `375×667`, `768×1024`, `1024×768`, `1280×800`, `1920×1080`) × 8 routes × 3 workspace modes (`course`, `split`, `studio`) = **72 runtime checks**, plus 6 palettes (`obsidian`, `midnight`, `carbon`, `daylight`, `cahier`, `chalk`) for WCAG contrast.
- **Environment note:** External CDN (`cdn.jsdelivr.net/npm/monaco-editor@0.52.2`) is unreachable in the offline sandbox (`net::ERR_INTERNET_DISCONNECTED`), so the editor automatically ran in its built-in textarea fallback (`js/editor.js`); local `/lsp/java` WebSocket is also unavailable without `jdtls`. Neither blocks UI/DOM auditing.

---

## Findings

### F1 — Unreadable Scaled SVG Diagram Text on Narrow Viewports
- **Severity:** High (P1)
- **Route / Component:** `svg.diagram-svg` inside `.diagram-canvas` (`ch1-histoire`, `ch1-maven`, `ch4-serveur-sgbd`, `ch6-commit-rollback`, `ch9-flux-operation-mvc-dao`, etc.)
- **Viewport:** `mobile-360`, `mobile-375`, `desktop-1280` (split pane)
- **Evidence / Repro:** Baseline `shared/ui-audit/raw/audit.json` reported `minFontPx = 3.9px` at `360px`, `4.1px` at `375px`, and `6.7px` in `1280px` split mode across **32 / 72** matrix rows.
- **Root Cause:** `js/diagram.js` emitted `style="max-width: 100%; height: auto;"` with no minimum scale floor, shrinking wide diagrams (`806–1024px` viewBox) below `0.4×` inside narrow columns.
- **Status:** **Fixed** (`MIN_SCALE = 0.82` in `js/diagram.js` + `overflow-x: auto; justify-content: safe center;` on `.diagram-canvas` in `css/styles.css`). Page `hScroll` remains `0`, and `svgTiny` dropped from **32 → 0**.

### F2 — WCAG AA Contrast Failure on `daylight` Primary Action Pill
- **Severity:** High (P1)
- **Route / Component:** `.example-btn.example-run` (`span` "Exécuter") on course topic pages
- **Viewport:** All viewports (`daylight` light palette)
- **Evidence / Repro:** `contrastProbe()` measured `rgb(37, 99, 235)` on `rgb(222, 230, 247)` = **4.11:1** (12px normal text requires **4.5:1**).
- **Root Cause:** `--accent` (`#2563eb`) over `--accent-soft` (`rgba(37, 99, 235, 0.1)`) lacks sufficient luminance separation on light themes.
- **Status:** **Fixed** via `[data-theme="light"] .example-btn.example-run { color: color-mix(in srgb, var(--accent) 78%, var(--text)); }`. Post-fix contrast failures on `daylight`: **0**.

### F3 — WCAG AA Contrast Failure on `cahier` Muted Text Token
- **Severity:** High (P1)
- **Route / Component:** `span.topic-index` inside `.topic-state`, and `small` inside `.topic-step-copy`
- **Viewport:** All viewports (`cahier` warm paper light palette)
- **Evidence / Repro:** `contrastProbe()` measured `rgb(120, 106, 90)` (`#786a5a`) on `#eee7d9` = **4.26:1** and on `#eee1d4` = **4.09:1** (< 4.5:1).
- **Root Cause:** `--text-muted: #786a5a` in `[data-palette="cahier"]` was slightly too light against tinted notebook surfaces.
- **Status:** **Fixed** by darkening `--text-muted` in `[data-palette="cahier"]` to `#6f6252` (**4.81:1** on `#eee7d9`, **4.61:1** on `#eee1d4`). Post-fix contrast failures on `cahier`: **0**.

### F4 — Undersized Interactive Controls (< 24px Height)
- **Severity:** Medium (P2)
- **Route / Component:** `a#brand-link` (`91×21px`), `button.code-copy` (`55×23px`), `button#btn-console-toggle` (`86×23px`), `span.tab-close` (`16×16px`)
- **Viewport:** Desktop (`1280×800`) and Mobile (`375×667`)
- **Evidence / Repro:** Baseline `pageProbe()` flagged 5 controls `< 24px` on desktop and 2 on mobile (WCAG 2.2 Target Size Minimum 2.5.8).
- **Root Cause:** Inline links and compact toolbar buttons lacked `min-height: 24px`.
- **Status:** **Partially fixed** — added `min-height: 24px` to `.brand-name`, `.code-copy`, and `.console-toggle`. Mobile undersized targets: **2 → 0**; Desktop: **5 → 2** (`span.tab-close` inside the 32px tab strip was intentionally deferred to avoid altering dense editor tab geometry).

### F5 — Initial Load CLS in Split Mode (`ch1-maven`, `ch9`)
- **Severity:** Medium (P2)
- **Route / Component:** `#playground-pane`, `#pg-body`, `#console-view`
- **Viewport:** `desktop-1280` / `wide-1920` in `split` mode
- **Evidence / Repro:** Load-time `PerformanceObserver` (`layout-shift`) recorded `CLS = 0.5478` at `t = 271ms` on `#playground-pane` for `ch1-maven` (and `0.0781` on `course`/`studio`).
- **Root Cause:** Asynchronous layout settle of `#playground-pane` and `#console-view` after initial DOM render / fallback editor hydration.
- **Status:** **Deferred** — fixing requires refactoring split-pane initialization in `js/playground.js` / `js/app.js`, which risks regressing desktop split resizing. Logged in `change-log.md`.

### F6 — Optional Landing Page Clipping on Extreme Viewports (Caught During Build)
- **Severity:** Medium (P2)
- **Route / Component:** `landing.html` (`.lp-name` at `1280×800` and `.lp-foot` at `320×480`)
- **Viewport:** `1280×800` and `320×480`
- **Evidence / Repro:** Screenshot inspection + `scripts/landing-check.js` caught `"Java Acad…"` truncation at `1280×800` and footer link clipping at `320×480`.
- **Root Cause:** Title font size scaled only by container height (`62cqh`) without a width cap; footer link copy was too long for `320px`.
- **Status:** **Fixed** (`min(calc(62cqh / var(--n, 1)), 7.5cqw)`, `line-height: 1.25`, `padding-block: 0.12em`, and concise footer link copy).

---

## Verified Clean Areas (Zero Defects Observed)
- **Horizontal page overflow (`hScroll`):** `0` across all 72 runtime checks.
- **Offscreen elements:** `0` across all 72 runtime checks.
- **ARIA & semantics:** `0` unnamed buttons/links, `0` unlabelled inputs, `0` images missing `alt`, `lang="fr"`, `1` `<main>`, `1` `<h1>`.
- **Invalid hash route (`#/zz/none`):** Gracefully falls back to default chapter without runtime exception.
- **Java examples & content integrity:** `npm run check` passed **73 / 73** examples (`0` failures).

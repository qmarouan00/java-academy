# Change Log — `chore/ui-audit-and-landing-branch`

## 1. Surgical UI/UX Fixes (Existing App — Zero Redesign)

| File | Change | Root Defect Fixed |
|---|---|---|
| `css/styles.css` | Darkened `[data-palette="cahier"] --text-muted` from `#786a5a` to `#6f6252`. | **F3:** WCAG AA contrast failure (`4.09:1` / `4.26:1` → `4.61:1` / `4.81:1`). |
| `css/styles.css` | Added `[data-theme="light"] .example-btn.example-run { color: color-mix(in srgb, var(--accent) 78%, var(--text)); }`. | **F2:** WCAG AA contrast failure on `daylight` primary pill (`4.11:1` → `≥ 4.5:1`). |
| `css/styles.css` | Added `min-height: 24px` to `.brand-name`, `.code-copy`, and `.console-toggle`. | **F4:** Undersized interactive targets (`21px` / `23px` → `≥ 24px`; mobile targets `< 24px`: `2 → 0`). |
| `css/styles.css` | Updated `.diagram-canvas` to `justify-content: safe center; overflow-x: auto;`. | **F1:** Prevents clipped or unreadable SVG diagrams on narrow viewports while keeping page `hScroll = 0`. |
| `js/diagram.js` | Added `MIN_SCALE = 0.82` and emitted `min-width: Math.round(vw * MIN_SCALE) + 'px'` on `.diagram-svg`. | **F1:** Eliminated illegible `< 8.5px` SVG text (`32 → 0` across 72 runtime checks). |

## 2. Multi-Project Scalability & Optional Single-Screen Landing Page

| File | Purpose |
|---|---|
| `projects.json` | Minimal config-driven project registry for sharing/linking sibling projects in separate folders (`index.html` has zero dependency on it). |
| `landing.html` | Optional single-screen, zero-scroll project index (`/` continues serving `index.html`). |
| `css/landing.css` | Locked `100dvh` / `overflow: hidden` unconventional typographic index with vertical collection rail, container-query sizing (`min(calc(62cqh / var(--n, 1)), 6.2cqw)`), low-height & narrow fallbacks, and `@font-face` slot for **NewBlack Typeface Regular** (`vendor/fonts/NewBlack-Regular.woff2` + `local()` + Georgia serif fallback). |
| `js/landing.js` | Loads `projects.json` with safe URL validation, inherits saved app palette from `localStorage`, and provides an offline/error fallback entry. |

## 3. Audit & Verification Tooling

| File | Purpose |
|---|---|
| `scripts/ui-audit.js` | Zero-dependency Chrome DevTools Protocol audit harness (72 viewport × route × mode checks + 6-palette WCAG contrast + ARIA/targets/CLS). |
| `scripts/landing-check.js` | Automated 24-case single-screen / zero-scroll / zero-clipping verifier + screenshot capture for `landing.html`. |
| `IMPLEMENTATION_PLAN.md` | Root implementation, scalability, landing spec, and merge-criteria plan. |
| `shared/ui-audit/*.md` | `ui-audit-report.md`, `ui-consistency-spec.md`, `change-log.md`, `before-after-checks.md`, plus raw JSON/PNG evidence in `shared/ui-audit/raw/`. |

## 4. Deferred / Risky Items (Not Changed in This Pass)

1. **`span.tab-close` (`16×16px`) inside the 32px Studio tab strip:** Enlarging to `24×24px` alters tab strip padding and file-tab density; deferred for explicit visual review.
2. **Split-mode initial CLS (`0.548` on `ch1-maven` / `ch9` desktop split):** Caused by `#playground-pane` asynchronous layout settle at `~270ms`. Fixing requires refactoring split-pane initialization in `js/playground.js` / `js/app.js`; deferred to avoid regressing desktop split resizing.
3. **`vendor/fonts/NewBlack-Regular.woff2` binary asset:** Commercial font is not present in the repo. Clean `@font-face` slot is wired in `css/landing.css`; drop the licensed file at `vendor/fonts/NewBlack-Regular.woff2` to activate.
4. **Offline Monaco CDN (`cdn.jsdelivr.net`):** Unreachable in offline environments; `js/editor.js` already falls back cleanly to the built-in textarea editor.

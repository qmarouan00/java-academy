# Implementation Plan — UI/UX Audit, Multi-Project Scalability & Optional Single-Screen Landing Page

## 1. Branch Strategy & Guardrails

- **Working branch:** `chore/ui-audit-and-landing-branch` (branched from `master` at `d8cf54f`). Never commit directly to `main`/`master`.
- **No existing-UI redesign:** Existing study screens (`index.html`, course reader, Monaco/fallback studio, AI tutor, 20 palettes) remain visually intact.
- **Surgical fixes only:** Every change traces back to measured runtime or static evidence in `shared/ui-audit/ui-audit-report.md`.
- **Verification before merge:** All 73 Java examples (`npm run check`), runtime DOM audit (`scripts/ui-audit.js`), and single-screen landing check (`scripts/landing-check.js`) must pass.

---

## 2. Tool-Driven Audit Summary

Audited via headless Chrome DevTools Protocol (`HeadlessChrome/160.0.8195.19`) using `scripts/ui-audit.js` across **6 viewports** (`360×740`, `375×667`, `768×1024`, `1024×768`, `1280×800`, `1920×1080`), **8 routes** (including wide/tall SVG diagrams and invalid hash fallback), **3 workspace modes** (`course`, `split`, `studio`), and **6 palettes** (3 dark, 3 light) — **72 matrix rows** total.

### Verified Findings (Before Fixes)
1. **P1 — Unreadable scaled SVG diagram text on narrow viewports (32 / 72 cases):** Wide SVG diagrams (`ch1-histoire`, `ch6-commit-rollback`, etc.) scaled below `0.4×`, shrinking pill labels down to `3.9–4.1px` on `360px`/`375px` mobile viewports.
2. **P1 — WCAG AA contrast failures on light palettes (3 failures across 2 palettes):**
   - `daylight`: `.example-btn.example-run` (`rgb(37,99,235)` on `rgb(222,230,247)`) = **4.11:1** (< 4.5:1).
   - `cahier`: `--text-muted` (`#786a5a`) on `topic-state` (`#eee7d9`) = **4.26:1** and `topic-step-copy` (`#eee1d4`) = **4.09:1** (< 4.5:1).
3. **P2 — Undersized interactive controls (< 24px target height):**
   - `a#brand-link` (`91×21px`), `button.code-copy` (`55×23px`), `button#btn-console-toggle` (`86×23px`), and `span.tab-close` (`16×16px`).
4. **P2 — Load-time CLS on split-mode desktop (`0.548` on `ch1-maven` / `ch9`):** `#playground-pane` shifts at ~270ms during initial pane initialization (documented; left untouched in this pass to avoid destabilizing split-pane resizing logic).
5. **No horizontal overflow or offscreen elements:** `hScroll = 0` and `offscreen = 0` across all 72 viewport/route/mode combinations; `0` missing ARIA names/labels/alts.

---

## 3. Multi-Project Scalability Architecture

To reuse this codebase across sibling learning projects kept in separate folders without over-engineering or coupling `index.html`:

- **Registry manifest (`projects.json`):** Single flat JSON manifest at repo root listing sibling projects (`id`, `title`, `subtitle`, `meta`, `entry`, `folder`, `status`).
- **Zero coupling to core app:** `index.html` and `js/*.js` do not read or depend on `projects.json`. Existing URLs (`/#/ch1/ch1-histoire`) work identically.
- **Adding a sibling project:** Drop the sibling project in its own folder (e.g., `../sql-academy/` or `projects/sql-academy/`) and append one entry to `projects.json`. `landing.html` adapts its row sizing (`--n`) automatically.

---

## 4. Optional Single-Screen Landing Page Specification

- **Entry point:** `landing.html` (strictly optional; `/` continues to serve `index.html` unchanged).
- **Zero-scroll viewport lock:** `html.landing, body { height: 100%; overflow: hidden; }` and `.lp { position: fixed; inset: 0; height: 100dvh; overflow: hidden; }`.
- **Unconventional editorial layout:** Full-bleed typographic table-of-contents index (`01`, `02`, …) with container-query row scaling (`clamp(18px, min(calc(62cqh / var(--n, 1)), 7.5cqw), 112px)`), a vertical bottom-to-top collection rail (`writing-mode: vertical-rl; transform: rotate(180deg)`), and a minimal baseline footer. No hero banner, no navbar, no 3-column card grid, no CTA stack.
- **Graceful low-height / narrow fallback:** `@media (max-height: 420px)` hides secondary aside & footer; `@media (max-width: 560px)` collapses to 2 columns so nothing ever clips or scrolls.
- **Theme inheritance:** `js/landing.js` reads the saved `java-academy:state:v1` palette from `localStorage` and reuses `css/styles.css` palette tokens (`--bg`, `--text`, `--accent`, `--border-strong`).
- **Typography — NewBlack Typeface Regular:**
  - Wired in `css/landing.css` via `@font-face` (`font-family: 'NewBlack'`, weight `400`, `font-display: swap`) checking `local('NewBlack Regular')` / `local('NewBlack-Regular')` / `local('NewBlack')`, then `url('../vendor/fonts/NewBlack-Regular.woff2') format('woff2')`.
  - Safe fallback stack: `'NewBlack', Georgia, 'Iowan Old Style', 'Times New Roman', serif`.
  - **Flagged asset gap:** `vendor/fonts/NewBlack-Regular.woff2` is a commercial typeface and is **not** present in the repo. Dropping the licensed `.woff2` file at `vendor/fonts/NewBlack-Regular.woff2` activates it automatically with zero CSS changes. No unverified external CDN URLs were added.

---

## 5. Phased Execution

1. **Phase 1 — Branch & Baseline Audit:** Switch to `chore/ui-audit-and-landing-branch`, build `scripts/ui-audit.js` (raw CDP), capture 72-row baseline (`shared/ui-audit/raw/audit.json`).
2. **Phase 2 — Surgical Fixes:**
   - Darken `cahier` `--text-muted` from `#786a5a` to `#6f6252` (4.61:1 / 4.81:1).
   - Darken light-theme `.example-btn.example-run` text via `color-mix(in srgb, var(--accent) 78%, var(--text))`.
   - Enforce `min-height: 24px` on `.brand-name`, `.code-copy`, and `.console-toggle`.
   - Set `MIN_SCALE = 0.82` in `js/diagram.js` + `overflow-x: auto; justify-content: safe center;` on `.diagram-canvas` so wide SVG diagrams stay legible (`≥ 9px`) on mobile without causing page horizontal scroll.
3. **Phase 3 — Scalability & Optional Landing Page:** Add `projects.json`, `landing.html`, `css/landing.css`, `js/landing.js`, and `scripts/landing-check.js`.
4. **Phase 4 — Post-Fix Verification & Docs:** Re-run full 72-row audit (`audit-after.json`), `landing-check.js` (24 viewport×palette cases), and `npm run check` (73 Java examples); finalize all docs in `shared/ui-audit/`.

---

## 6. Verification & Rollback / Merge Criteria

- **Merge gates:**
  - `npm run check` exits `0` (73/73 examples passing).
  - `scripts/ui-audit.js` reports `0` contrast failures, `0` page horizontal overflows, `0` mobile touch targets `< 24px`, `0` illegible `< 8.5px` SVG text.
  - `scripts/landing-check.js` exits `0` across all 24 viewport × palette cases (including `320×480` and `1280×360`).
- **Rollback:** All changes live on `chore/ui-audit-and-landing-branch`. Deleting `landing.html`, `css/landing.css`, `js/landing.js`, `projects.json` cleanly removes the optional landing layer without affecting `index.html`.

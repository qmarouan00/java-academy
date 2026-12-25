# Before / After Verification Matrix

All measurements captured via `HeadlessChrome/160.0.8195.19` (`scripts/ui-audit.js`, `scripts/landing-check.js`) and `npm run check` (`scripts/validate.js`).

---

## 1. Core Application Matrix (72 Runtime Checks)

| Check | Before (`audit.json`) | After (`audit-after.json`) | Delta / Status |
|---|---|---|---|
| Total viewport × route × mode rows | 72 | 72 | Full matrix re-verified |
| Page horizontal overflow (`hScroll > 0`) | 0 / 72 | 0 / 72 | Clean |
| Offscreen elements | 0 / 72 | 0 / 72 | Clean |
| Illegible scaled SVG diagram text (`< 8.5px`) | **32 / 72** (`3.9–6.7px`) | **0 / 72** (`≥ 9.0px`) | Fixed (`MIN_SCALE = 0.82` + local scroll) |
| WCAG AA contrast failures (`obsidian`, `midnight`, `carbon`, `chalk`) | 0 | 0 | Clean |
| WCAG AA contrast failures (`daylight`) | **1** (`4.11:1` on `.example-run`) | **0** | Fixed |
| WCAG AA contrast failures (`cahier`) | **2** (`4.09:1`, `4.26:1` on `--text-muted`) | **0** | Fixed |
| Mobile undersized touch targets (`< 24px`) | **2** (`a#brand-link`, `button.code-copy`) | **0** | Fixed |
| Desktop undersized controls (`< 24px`) | **5** | **2** (`span.tab-close` 16×16 only) | 3 fixed; `tab-close` deferred |
| ARIA missing names / labels / alt | 0 / 0 / 0 | 0 / 0 / 0 | Clean |
| Load-time CLS > 0.1 (after removing harness click artifact) | 14 (with click artifact) / 4 load-only | **4 / 72** (`ch1-maven`, `ch9` split) | Deferred (see `change-log.md`) |
| `npm run check` (73 Java examples) | 73 / 73 | 73 / 73 | Clean |

---

## 2. Optional Single-Screen Landing Page (`landing.html` — 24 Checks)

Verified by `node scripts/landing-check.js` across **8 viewports × 3 palettes** (`obsidian`, `cahier`, `daylight`):

| Viewport | `sx` (horiz. scroll) | `sy` (vert. scroll) | Offscreen | Clipped Text | Palettes Tested | Status |
|---|---|---|---|---|---|---|
| `320×480` (extreme mobile) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `360×740` (small mobile) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `375×667` (iPhone SE) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `768×1024` (tablet) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `1024×768` (laptop) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `1280×800` (desktop) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `1280×360` (extreme low height) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |
| `1920×1080` (wide desktop) | 0 | 0 | 0 | 0 | obsidian, cahier, daylight | PASS |

- **Result:** **24 / 24 PASS** (`OK : aucun défilement ni débordement sur 24 cas`).
- **Font wiring check:** Computed `fontFamily` starts with `NewBlack`; `document.fonts.check('16px NewBlack') === false` confirms the commercial font file is not yet placed at `vendor/fonts/NewBlack-Regular.woff2`, and the safe serif fallback (`Georgia`) rendered cleanly without clipping.

---

## 3. State Verification

| State | Route / Component | Observed Behavior |
|---|---|---|
| Invalid hash fallback | `#/zz/none` | Falls back cleanly to default chapter; 0 JS exceptions |
| Offline Monaco CDN | Studio editor (`js/editor.js`) | Textarea fallback activates automatically; editing works |
| Missing/failed `projects.json` | `landing.html` (`js/landing.js`) | Renders built-in `FALLBACK` entry (`Java Academy → index.html`) |
| Empty `projects: []` | `landing.html` (`js/landing.js`) | Renders `.lp-empty` ("Aucun projet enregistré.") centered in viewport |
| Saved theme inheritance | `landing.html` | Reads `java-academy:state:v1` palette from `localStorage` |

# UI Consistency Specification (Ground Truth)

Extracted directly from `css/styles.css`, `css/landing.css`, and runtime computed styles in `shared/ui-audit/raw/audit-after.json`.

---

## 1. Theme & Color Architecture

Java Academy defines **20 palettes** (`10 dark`, `10 light`) via `[data-palette="..."]` and `[data-theme="dark"|"light"]` on `<html>`:
- **Dark (10):** `obsidian` (default), `roast`, `forest`, `midnight`, `dusk`, `carbon`, `solar`, `wine`, `lagoon`, `ember`
- **Light (10):** `daylight`, `cahier`, `sage`, `mist`, `blush`, `chalk`, `honey`, `lilac`, `coral`, `orchid`

### Canonical Semantic Tokens (`:root` / `obsidian` baseline)
| Category | Tokens |
|---|---|
| **Surfaces** | `--bg`, `--surface`, `--surface-elevated`, `--surface-hover` |
| **Borders** | `--border`, `--border-strong` |
| **Text** | `--text`, `--text-prose`, `--text-secondary`, `--text-muted` |
| **Accents & States** | `--accent`, `--accent-solid`, `--accent-solid-hover`, `--accent-soft`, `--green`, `--green-soft`, `--amber`, `--amber-soft`, `--red`, `--red-soft` |
| **Syntax Highlighting** | `--tok-kw`, `--tok-type`, `--tok-str`, `--tok-num`, `--tok-comment`, `--tok-anno` |
| **Elevation & Scroll** | `--shadow-elevated`, `--scrollbar-thumb`, `--scrollbar-thumb-hover` |

### Contrast Rule
- Normal text (`< 18.66px` bold / `< 24px` regular) MUST meet **WCAG AA ≥ 4.5:1** against its effective composited surface across all palettes.
- Light palettes using tinted `--accent-soft` chips MUST darken foreground label color via `color-mix(in srgb, var(--accent) 78%, var(--text))`.

---

## 2. Typography

### Application Fonts (Local WOFF2 in `vendor/fonts/`)
- **UI & Prose (`--font-sans`):** `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`
- **Code & Diagrams (`--font-mono`):** `'IBM Plex Mono'` (default), switchable to `'Source Code Pro'`, `'Fira Code'`, or `'JetBrains Mono'`
- **Editor Size (`--code-size`):** `13px` default (clamped `12px–16px`)

### Optional Landing Page Font (`css/landing.css`)
- **Token:** `--font-landing: 'NewBlack', Georgia, 'Iowan Old Style', 'Times New Roman', serif`
- **Asset Slot:** `@font-face` loads `local('NewBlack Regular')` / `local('NewBlack-Regular')` / `local('NewBlack')`, then `url('../vendor/fonts/NewBlack-Regular.woff2') format('woff2')`.
- **Current Repo Status:** Commercial `.woff2` file is not committed; safe serif fallback (`Georgia`) renders until `vendor/fonts/NewBlack-Regular.woff2` is added locally.

---

## 3. Radii, Layout Dimensions & Z-Index Scale

### Radii Tokens
- `--radius-xs: 4px` (keycaps, compact buttons, inline badges)
- `--radius-sm: 6px` (tabs, inputs, sidebar items, pills)
- `--radius-md: 10px` (code blocks, callouts, diagram containers, cards)
- `--radius-lg: 14px` (modals, popovers)
- `50%` (status dots, circular indicators)

### Chrome & Control Dimensions
- `--topbar-h: 48px`
- `--studio-header-h: 40px`
- `--statusbar-h: 28px`
- `--sidebar-w: 276px`
- `--explorer-w: 200px`
- **Minimum interactive target height:** `24px` (WCAG 2.2 AA 2.5.8) for standalone buttons/links (`.brand-name`, `.code-copy`, `.console-toggle`, toolbar controls).

### Z-Index Layers (Observed in `css/styles.css`)
| Layer | Values |
|---|---|
| Base / sticky chrome | `6`, `12`, `15`, `20`, `25` |
| Sidebars / overlays | `30`, `35`, `40`, `45` |
| Popovers / floating panels | `60`, `75`, `80`, `85`, `90` |
| Modals / top overlays | `120` |

### Responsive Breakpoints & Motion
- `max-width: 1024px` (tablet / mobile shell transition; `min-width: 1025px` desktop rules)
- `max-width: 768px` (compact course & studio layout)
- `max-width: 640px` (mobile compact chrome)
- `prefers-reduced-motion: reduce` (disables transitions/animations across app and landing page)

---

## 4. Diagram & Media Rules

- All structured diagrams render via `js/diagram.js` into inline `<svg class="diagram-svg">` with explicit `viewBox` and `max-width: 100%; height: auto;`.
- Minimum scale floor `MIN_SCALE = 0.82` guarantees pill text stays legible (`≥ 9px`) on narrow viewports; `.diagram-canvas` provides `overflow-x: auto; justify-content: safe center;` so wide diagrams scroll locally without causing page-level horizontal overflow.
- All diagram colors MUST reference CSS custom properties—zero hardcoded hex fills or strokes.

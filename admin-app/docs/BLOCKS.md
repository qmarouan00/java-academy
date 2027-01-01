# Building blocks — catalogue

> Screens are assembled from these. Each block is one `.tsx` + one `.css` in `src/blocks/`, imports only `core/` and
> `components/ui/`, and never knows which screen uses it. Need something new? Build it as a block first if a second
> screen could use it; otherwise keep it inside the feature folder.

| Block | File | Use it for | Key props |
|---|---|---|---|
| `Stack` | `layout.tsx` | Vertical rhythm between the sections of a screen | `as?: "div" \| "section"` |
| `Columns` | `layout.tsx` | Responsive columns by available width | `layout: "two" \| "main-side" \| "three"`, `stretch?` |
| `Toolbar` | `layout.tsx` | Filter bar above a list (`<search>`) | `summary?` (right side: count, export) |
| `Panel` | `panel.tsx` | The titled card everything lives in | `icon`, `title`, `description?`, `actions?`, `as?` |
| `StatGrid` / `StatCard` | `stat-card.tsx` | KPIs; numbers tween on change | `label`, `value: number \| string`, `format?`, `hint?`, `tone?`, `icon?`, `href?` |
| `AnimatedNumber` | `animated-number.tsx` | Any number that should tween | `value`, `format?` |
| `TimeSeries` | `time-series.tsx` | Trends (area) or counts per bucket (bar); morphs when data changes | `data`, `series[{key,label,color}]`, `xKey?`, `kind?`, `size?`, `label` |
| `RankedBars` | `row-list.tsx` | Ranked share: pages, countries, statuses | `items[{key,label,value,hint?}]`, `format?` |
| `RowList` / `Row` | `row-list.tsx` | Label → value lists (`<ul>`) | `empty?`; Row: `label`, `muted?`, `strong?` |
| `DataTable` | `data-table.tsx` | Sortable, paginated tables | `rows`, `columns[]`, `rowKey`, `onRowClick?`, `initialSort?`; column flags `numeric`, `grow`, `nowrap`, `muted`, `hideBelow` |
| `DetailSheet` (+ `DetailFields`, `DetailField`, `DetailActions`) | `detail-sheet.tsx` | Row details in a right drawer | `open`, `onOpenChange`, `title`, `footer?` |
| `Timeline` | `timeline.tsx` | Dated events, newest first (`<ol>`) | `items[{id,ts,icon,title,detail?,tone?}]` |
| `SettingList` / `SettingRow` | `setting-row.tsx` | Switches and numeric settings (`<fieldset>`) | Row: `htmlFor`, `label`, `hint?`, `unit?` |
| `Field` / `FieldGrid` / `FormActions` | `setting-row.tsx` | Stacked form fields and the save row | `htmlFor`, `label`; grid `columns?: 2 \| 3` |
| `SearchField` | `search-field.tsx` | Text filter with a search icon | Input props |
| `StatusBadge` | `status-badge.tsx` | State pill, always with a text label | `tone: ok \| warn \| bad \| info \| neutral` |
| `ConfirmAction` | `confirm-action.tsx` | Any destructive or irreversible action | `trigger`, `title`, `description`, `onConfirm`, `destructive?` |
| `LoadingBlock` / `ErrorState` / `EmptyState` | `states.tsx` | The three non-happy states of every panel | — |

## Shared shell pieces (not blocks, live in `src/shell/`)
`Topbar` (title, live visitors, data status, search) · `FilterBar` (global period/segments) · `AppSidebar` · `CommandPalette` · `Warmup`.

## Core helpers used by screens
`useApi(path)` (cached data) · `useFilters()` + `withFilters()` + `inDateSpan()` (global period) · `useUrlState()` (filters in the URL) ·
`act()` (run a mutation with a toast) · `invalidateQueries(prefix)` · `fmtNumber/fmtDateTime/fmtRelative/fmtDuration/fmtPct` ·
labels in `core/labels.ts` (courses, pages, audit actions, severities, auth events).

# STATE — handoff file

**Branch:** feat/design-system-admin-app · **Read next:** `docs/ARCHITECTURE.md`, `docs/BLOCKS.md`, `docs/ADDING-A-FEATURE.md`, `docs/CHANGELOG.md`

## Where we are
13 screens (overview, live, traffic, usage, users, reviews, health, security, alerts, controls, assistant, system, audit), built from
`src/blocks/`, with a global URL-based filter, co-located semantic CSS and French/English text (ADR 0005). `npm run check` is green.

## How it was verified
- Sandbox API (repo copy without secrets, port 3399) with ~13 months of backfilled traffic (`/tmp/claude-1000/backfill.cjs`),
  seeded reviews/telemetry, a mock Groq (`GROQ_BASE_URL`) for the assistant.
- Playwright run over every screen (no console errors), filter presets (12 months → monthly, today → hourly, 30 days → daily),
  sidebar links keep the period, custom dates, IP labelling, user timeline.
- Language: every screen loaded in FR and EN (no crash, `<html lang>` follows, no French left except server-sent names).

## Not done / next
- Error log verified with the empty state only (the sandbox produced no server errors); its shape comes from server `recordError()`.
- "Restart server" not executed in tests. Assistant tested against a mock, not the real Groq API.
- Old admin features intentionally not ported: local Railway CLI actions, archived-reviews merge (need the old local server).
- Server-sent text (service/flag names and descriptions, API errors) stays French: it comes from the API.
- Ideas: comparison with the previous period on stat cards; saved filter presets; bulk actions in tables.

## Known problems
- API default credentials (`admin`/`admin2026`, `moderator`/`mod2026`) when env vars are unset: set real ones in production.

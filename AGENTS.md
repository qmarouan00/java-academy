# AGENTS.md — Learn Academy

Read `docs/STATE.md` first (where we are), then this file. Keep it short; add a line only when an agent repeats a mistake.

## What this is
Interactive university courses (Java, BDD, COO/UML, Recherche Opérationnelle): static HTML/CSS/vanilla JS pages + a small
zero-dependency Node server (`server.js`, `server/`) + a local admin console. Hosted as a static bundle (`dist/`) and on Railway.

## Commands
- Run the site: `node server.js` → http://localhost:3333
- Content/structure checks: `npm run check` (exercises), `npm run qa`, `npm run qa:uml`, `npm run qa:ro`
- Shared-shell consistency: `npm run check:pages` · cache-busters: `npm run stamp` / `npm run check:stamps`
- Production bundle: `npm run build:check` (stamps, build, QA, page check)
- Admin console (new): `cd admin-app && npm run dev` (port 4455), `npm run check`, `npm run new:feature -- <id> "<Title>"`

## Rules
- Never edit `?v=` cache-busters by hand: run `npm run stamp` after changing a CSS file.
- A script added to one course page belongs on all of them (same order): `npm run check:pages` enforces it.
- The admin is `admin-app/`. The old `admin/` dashboard is retired (archived outside the repo on 2027-01-01, see `docs/STATE.md`);
  `admin/` stays in .gitignore so a restored copy can never be committed.
- `.env`, `export-reviews.sh`, `.data/` hold real secrets/data and are gitignored. Never print, copy or commit their contents.
- Never test admin features against production. Run a sandbox copy of the API (see `admin-app/docs/STATE.md`).
- `vendor/`, `resources/`, `dist/` are not hand-edited (dist is generated).
- Do not invent UI components or API shapes: read the component source / the running API first. shadcn components come only
  from the official CLI inside `admin-app/`.
- Unknown is a valid answer. Ask instead of guessing.

## Where things are
`*.html` pages · `css/` · `js/core/` shared engine · `js/courses/<course>/` per-course code · `data/<course>/` content ·
`server/` API modules · `scripts/` QA/build tools · `admin-app/` Next.js + shadcn admin · `docs/` state and decisions.

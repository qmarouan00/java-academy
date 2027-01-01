# STATE — handoff file

**Branch:** feat/design-system-admin-app (from feat/winter-scene)

## Done on this branch
- `admin-app/`: new Next.js + shadcn admin console, 13 screens, French/English, light/dark, roles. See `admin-app/docs/STATE.md`.
- Old `admin/` dashboard retired: archived to `~/Backups/learn-academy/admin-legacy-2027-01-01.tar.gz` (+ README, sha256)
  on the owner's machine and removed from the working tree. It was never committed.
- Server: brotli/gzip + ETag revalidation for static assets (`server/http.js`), the old admin server had the same (archived).
- Public pages: landing titles no longer truncated, mobile footer clear of the rail, touch targets >= 44px on coarse pointers,
  review chips taller with an edge fade, accent-text contrast AA, snow fades behind dialogs, scripts deferred on course pages.
- Tooling: `scripts/stamp-assets.js` (content-hash cache busters), `scripts/check-pages.js` (shared shell consistency).

## Not done / next
- Not ported on purpose: the old admin's local Railway CLI actions and archived-reviews merge.
- Course pages still repeat one HTML head/tail per page (guarded by `check:pages`, not yet generated from one template).
- Large files worth splitting: `css/styles.css` (~187 KB), `js/core/diagram.js` (~212 KB), `server/admin-store.js` (~75 KB).
- Root `package-lock.json` is untracked (not created by this work); decide whether to commit or delete it.

## Known problems
- API default admin credentials when env vars are unset (`admin`/`admin2026`, `moderator`/`mod2026`): set them in production.
- UI tests (`npm run test:ui`, `landing-check`) need geckodriver / Chrome that are not installed by default.

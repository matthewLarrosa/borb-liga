# Borb Liga

A pickup soccer matchbook for friends. Deal temporary sides, log one result per game, then explore player cards and teammate records. No schedule or permanent teams.

**First playable demo, not a live private league.** Fictional names and matches. No backend requests, accounts or storage. Reload to reset. Preview a photo locally and export the resulting card as PNG. Don't use this build to keep real records.

## Run

Node 24+ and npm. `npm ci`, `npm run dev`. Open the local URL. `npm run build` type-checks and bundles a portable `dist/index.html` that works offline. Serve that folder as a static site for a public demo. No environment variables needed.

- `npm test` — statistics and lineup tests.
- `npx playwright install chromium` then `node smoke.mjs` after building. Alternatively use `CHROME=1 node smoke.mjs` with Chrome installed.
- Try Shuffle, deselect one player, deal teams, swap portraits and use the lineup. Tap counters to record contributions. Toggle Add to subtract. Check the result and open Cards to see chemistry and try a photo.

## Scope

See [design notes](DESIGN.md) for proposed scoring, architecture and release gates. Demo models a single admin. Production auth, database, invitations, import, private photo storage, PWA installation and multi-device sync are **not implemented**. Never deploy private records into this static bundle.

Contributions: commit subjects must match `feat(subject): message`, e.g. `feat(cards): export a season portrait`. Keep real rosters, photos, workbooks and secrets out of source, screenshots and fixtures.

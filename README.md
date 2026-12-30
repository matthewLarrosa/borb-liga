# Borb Liga

A pickup soccer matchbook for friends. Deal temporary sides, log one result per game, then explore player cards and teammate records. No scheduling or permanent teams.

## Public demo

Use Node 24+ and npm. `npm ci`, `npm run dev`. `npm run build` type-checks and produces a self-contained demo in `dist/index.html` with Apple system headings (platform fallback elsewhere) and bundled Work Sans. `/` and `/demo` use fictional data only. Reload resets edits and photos. Static hosting alone does **not** enable private leagues.

## Private league (one per Node deployment)

1. Provision a private PostgreSQL database and a Google OAuth web client. Register the exact callback `https://your-host/auth/callback` (local: `http://localhost:3000/auth/callback`). Configure OAuth test users if required. Use separate credentials for nonproduction environments.
2. Supply **server-only** environment variables: `DATABASE_URL` (use verified TLS on remote connections), `ORIGIN` (exact HTTPS origin without trailing slash, or `http://localhost:3000`), `OWNER_EMAIL` (verified Google email), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Optional `LEAGUE_NAME`, `LEAGUE_ZONE` (IANA, default America/New_York), `PORT` (3000). Never commit credentials or prefix them with VITE_.
3. Run `npm run build`, `npm run migrate`, `npm start` at repo root. Migrate uses `db/001.sql`. Serve the Node app, not a file server pointed at the repository. Only use a trusted deployment and restrict public ingress to HTTPS.
4. Open `/league` and sign in as owner. In League add roster players, then select your account and link it to a player. Grant friends access by verified Google email and assign their player and role. Share the `/league` URL. No invitation emails are sent. Access is denied by default. Owner is configured at initial setup, not transferable by changing an environment variable.
5. Members read matches and manage their own linked photo. Admins manage player additions, photos and game entry. Owners also manage account access. Revocation clears sessions and links, not history. Reload for other devices’ changes. Save conflicts require reloading and reapplying edits. Private game entry saves one local draft per account (IDs, sides, scores, date, no photos) on the same device for up to 24 hours. Use one tab. Sign-out, discard and successful submission clear the draft. Avoid shared devices. Recovery requires a connection to recheck access. Offline changes are never submitted automatically.

### Data boundaries

Private portraits (JPEG/PNG/WebP, up to 4 MB) are decoded and converted to 600 px images without original metadata. New card crops use alpha-preserving WebP with the selected edge treatment baked in. Older JPEGs still receive the circular fade when displayed. Re-upload the original PNG to recover previously flattened transparency. Stored in Postgres, served only to signed-in members. Include these in backup and storage budgets. Exported PNGs leave the app voluntarily. The first schema stores validated game sheets as JSONB, with optimistic version checks and revision history. No real league records ship with the repo. See [deployment, phone installation and backups](DEPLOY.md).

## Analytics and season archive

Stats → Form plots 5, 10, 20 or all appearances and a trailing five-game mean (uses available earlier appearances even outside the visible window). Drag to inspect and tap the readout for the game. Compare includes full-period player DNA, regardless of head-to-head filters. Chemistry shows same-side, opposing and without-teammate win rates. League map plots players with at least five appearances. Records link to source games. Matchday groups exact dates and downloads a PNG locally; its MVP uses total impact, not single-game MOTM count. Shuffle → Balance by OVR samples random splits minimizing the gap in average player rating, preserving team sizes. Unrated players use the league mean; this does not predict wins or adjust for a numbers advantage. All features use existing records, with no new data entry, tracking or external analytics services. Compare filters the same pair to shared teams, opposing teams or full-period totals. Groups require all selected players on the same side, with or without additional teammates. Production counts only the selected players. Archive spans seasons independently of the period selector; open a year to export a card. Cards reflect the current scoring rules, not frozen snapshots.

## Private Excel migration

Requires Python 3 and Node 24+. Use a **trusted local workbook** with the original Game Data, Game Log and League Summary layouts. Keep it outside this repo. The importer reads cached values, never executes formulas or uploads files. Recalculate and save in Excel first. Use a single year per workbook.

```sh
npm run import -- /absolute/path/to/workbook.xlsx 2026
```

Dry run by default. Review player spellings, per-game results, awards and discrepancies locally. For goal-credit conflicts only, repeat with `--goals=log` or `--goals=data` to explicitly select a source for all goal credits. Fix other discrepancies in a copy first. Back up your database, run `npm run migrate`, sign in once as owner, then add `--apply` to the reviewed command with server-only DATABASE_URL set. Exact names link to existing players. New names create guests. Use only for games not previously entered manually. Imports are atomic; identical year/game-number retries are skipped and conflicting reruns roll back. Year-only history appears before dated entries in chronological calculations; original game numbers set order. Imported games are read-only, with original awards preserved. Do not post dry-run output publicly.

## Verify

- `npm test`: scoring and authorization tests with embedded PostgreSQL (PGlite), including photo permissions, membership, idempotency, revisions and revocation.
- After building: `npx playwright install chromium`, `node smoke.mjs`, `node server/browser.mjs`. Alternatively set `CHROME=1` for installed Chrome. Private browser tests inject a test identity provider; production accepts only Google. Verify actual Google login and remote Postgres separately before inviting friends.
- See [design notes](DESIGN.md). Contributions must use `feat(subject): message`. Run `git config core.hooksPath .githooks` in a new clone. Keep real rosters, photos, workbooks and secrets out of source, screenshots and fixtures.

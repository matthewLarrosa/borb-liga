# Borb Liga

A pickup soccer matchbook for friends. Deal temporary sides, log one result per game, then explore player cards and teammate records. No scheduling or permanent teams.

## Public demo

Use Node 24+ and npm. `npm ci`, `npm run dev`. `npm run build` type-checks and produces a self-contained demo in `dist/index.html` with Apple system headings (platform fallback elsewhere) and bundled Work Sans. `/` and `/demo` use fictional data only. Reload resets edits and photos. Static hosting alone does **not** enable private leagues.

## Private league (one per Node deployment)

1. Provision a private PostgreSQL database and a Google OAuth web client. Register the exact callback `https://your-host/auth/callback` (local: `http://localhost:3000/auth/callback`). Configure OAuth test users if required. Use separate credentials for nonproduction environments.
2. Supply **server-only** environment variables: `DATABASE_URL` (use verified TLS on remote connections), `ORIGIN` (exact HTTPS origin without trailing slash, or `http://localhost:3000`), `OWNER_EMAIL` (verified Google email), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Optional `LEAGUE_NAME`, `LEAGUE_ZONE` (IANA, default America/New_York), `PORT` (3000). Never commit credentials or prefix them with VITE_.
3. Run `npm run build`, `npm run migrate`, `npm start` at repo root. Migrate uses `db/001.sql`. Serve the Node app, not a file server pointed at the repository. Only use a trusted deployment and restrict public ingress to HTTPS.
4. Open `/league` and sign in as owner. In League add roster players, then select your account and link it to a player. Grant friends access by verified Google email and assign their player and role. Share the `/league` URL. No invitation emails are sent. Access is denied by default. Owner is configured at initial setup, not transferable by changing an environment variable.
5. Members read matches and manage their own linked photo. Admins manage player additions, photos and game entry. Owners also manage account access. Revocation clears sessions and links, not history. Reload for other devices’ changes. Save conflicts require reloading and reapplying edits. Unsaved lineups are not durable.

### Data boundaries

Private portraits (JPEG/PNG/WebP, up to 4 MB) are decoded and converted to 600 px JPEGs without original metadata. Stored in Postgres, served only to signed-in members. Include these in backup and storage budgets. Exported PNGs leave the app voluntarily. The first schema stores validated game sheets as JSONB, with optimistic version checks and revision history. No real league records ship with the repo. Import, PWA installation and live hosting are separate milestones.

## Verify

- `npm test`: scoring and authorization tests with embedded PostgreSQL (PGlite), including photo permissions, membership, idempotency, revisions and revocation.
- After building: `npx playwright install chromium`, `node smoke.mjs`, `node server/browser.mjs`. Alternatively set `CHROME=1` for installed Chrome. Private browser tests inject a test identity provider; production accepts only Google. Verify actual Google login and remote Postgres separately before inviting friends.
- See [design notes](DESIGN.md). Contributions must use `feat(subject): message`. Run `git config core.hooksPath .githooks` in a new clone. Keep real rosters, photos, workbooks and secrets out of source, screenshots and fixtures.

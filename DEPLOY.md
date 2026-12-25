# Release checklist

## Fork and host

1. Fork this repository into your own GitHub account. Import **your fork** as a Vercel project using the root directory. Keep `vercel.json`, Vite, `npm run build` and `dist`. Use Node 24. No secrets are required for the fictional `/demo`. Don't share a protected preview as a production link. The `/league` route is intentionally disabled until configured.
2. Create a separate Neon Free PostgreSQL project near your function region. Run `db/001.sql` in its SQL editor, or run `npm run migrate` locally with a direct TLS PostgreSQL URL. Keep credentials out of Git and terminal history. Verify that players, games, members, sessions, photos and revisions exist. No database is shared between forks.
3. In Google Cloud, configure a consent screen and create an OAuth client of type Web application. Add your exact production `https://your-domain/auth/callback` as a redirect URI. Only openid/email scopes are requested. When in Testing, explicitly list the owner and invited Google accounts as test users.
4. In Vercel → Project → Settings → Environment Variables, **Production only**, set `ORIGIN` to the HTTPS origin without trailing slash, `OWNER_EMAIL` to the owner’s verified Google address, and `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DATABASE_URL` (Neon pooled URI with TLS). Mark secrets sensitive. Optional `LEAGUE_NAME` and `LEAGUE_ZONE`. Never use VITE_ for secrets. Preview deployments do not accept league traffic. Redeploy production after changes. Review all changes to the production branch before deploying.
5. In a signed-out browser `/api/state` should return 401 after setup (503 if unconfigured). Open `/league`, verify sign-in, create two players and link the owner. Test a viewer separately, including rejected edits and logout. The allowlist is separate from Google’s test-user list. Never publish private screenshots, exports or copied production data. The demo never reads league records.

## Install on phones

Open `/league` over HTTPS for private play, or `/demo` for the portfolio. iPhone Safari: Share → Add to Home Screen → Open as Web App. Android Chrome: menu → Install app or Add to Home screen. Sign in from the installed app. Check the logo, standalone launch, Google callback, portrait upload and game recovery on a real phone before rollout. The public shell can reopen offline after installation; private accounts must reconnect to load. Existing open games can continue counting offline. Retry explicitly once online. Do not clear site data with unsent drafts.

## Backup and recovery

Owner: League → Download records exports JSON with game history, revisions and player IDs. No logins, session data or photos. This portable export is not a full disaster recovery backup. For a restorable database backup, use PostgreSQL client tools matching the server or newer and direct connections through private libpq service profiles (source `borb`, empty test destination `borb_restore`):

```sh
umask 077
pg_dump -Fc --no-owner --no-acl --exclude-table-data=public.sessions --file="$HOME/borb-private.dump" 'service=borb'
pg_restore --exit-on-error --single-transaction --no-owner --no-acl --dbname='service=borb_restore' "$HOME/borb-private.dump"
```

Use a fresh file per backup outside the checkout. Encrypt storage, limit access, verify player/game counts and photo access in the isolated restore, and keep sessions empty. Make a backup before importing or migrating. Watch free-tier storage and compute; no paid plan is required by this repository. Free services do not guarantee uptime.

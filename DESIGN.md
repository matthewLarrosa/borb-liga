# Design and engineering decisions

## Interaction

One hand on a phone. White background, black typography, gray dividers, and a small blue selection mark. Use Space Mono for large display text and Work Sans for labels, controls and body copy. Radius 0–3 px. A small bird belongs to the app, not a team. Keep photo exports in the same palette. Photo fallback is an initial. Use the same portrait for team selection and season cards. Current prototype center-crops; add pan/zoom and private thumbnail processing before release. Never include real portraits in the public demo.

An admin chooses a player pool or repeats the last lineup. Random shuffle uses Fisher–Yates once before the reveal, not during animation. Choose side sizes or use manual pick order. Swap before kickoff. Each player belongs to exactly one side throughout a game. Shuffling alone writes no game. No skill balancing, schedule, RSVP or calendar setup. Preserve accepted lineups locally across reloads in production. Target a 4v4 in under a minute; verify on iOS Safari and Android Chrome.

## Scoring v0 (provisional)

One appearance per row. Credit team-only goals separately. No assist links. Sum each side and derive W/D/L. Teammate records count only shared sides, never opponents. Slice on league-local calendar year before aggregating. Archived players remain in history. Corrections replace the result, never add another appearance.

Impact points: goals 5 each then 3 after two; assists 3 then 1.5 after two; saves 1 then 0.5 after six. Add 2 on wins, 1 on draws. Both sides eligible. Share equal highest impact above 2; below that floor the demo makes no award. Preserve imported award recipients separately. These rules are a candidate, not a reconstruction of past results.

Cards require five appearances and at least two eligible peers including self. P is season peer percentile with midrank ties. F is fraction of appearances with that action. Round attributes to integers.

- SCO = 65 + 32 × (.35 P(goals/game) + .45 P(goals) + .20 F(goals)), capped at 95.
- DEF and CRE = 65 + 30 × (.65 P(rate) + .30 P(total) + .05 F), for saves and assists respectively. DEF is only a saves proxy.
- WIN uses the same 65 + 30 scaling, weighting win-rate percentile 60%, wins 25%, unbeaten rate 15%.
- IMP weights contributions/game percentile 55%, positive difference in contributions per win versus per loss 30%, award rate 15%. Empty outcome groups average zero. Check this assumption before freezing v1.
- CONS weights activity frequency of best and second best of SCO/DEF/CRE at 50% and 25%, any activity at 25%.
- Raw rating weights SCO and IMP 20% each, others 15% each. Bonus 0.3 × (mean of best two attributes − 80), bounded 0–2.5. OVR = round(65 + 30 × ((raw − 65)/30)^0.7), capped at 95. Gold starts at 88, Purple 85, Blue 80, Silver 70, otherwise Bronze. Highest trait selects archetype. Peer changes can change a rating even when a player sits out.

## Production contract — planned

One independently named private league per deployment. Static demonstration and authenticated app must be isolated. Serve a server-only Postgres API alongside the frontend. Google sign-in, explicit invitations with hashed single-use tokens, role checks on every private read/write. Members read and manage their own photo. Admins record and correct games. Owner manages access, archive, voids and exports. Never auto-link on name. Keep production secrets out of PR previews. Use private object storage, validate and re-encode photos, remove metadata and delete replaced assets. Keep free-tier limits visible. No public signup.

- league(id, name, time_zone); players(id, nickname, archived_at); members(provider_subject, unique nullable player_id, role, revoked_at); invites(token_digest, expires_at, used_at).
- games(id, played_on, season_year, source_key, other_a, other_b, version, voided_at); lines(game_id, player_id, side, goals, assists, saves), unique per player and game; awards(game_id, player_id, rule_version); revisions(game_id, actor, version, previous, changed_at).
- POST /games with client UUID, validate nonempty sides and nonnegative integers, transactionally write game, lines and awards. Identical retry returns same game; conflicting UUID returns 409. PATCH /games/:id checks version, records previous state and recomputes awards. GET /stats?year= scopes before aggregating. Never maintain mutable career totals.
- Private import: dry-run normalized game rows, map player aliases, preserve year without inventing dates, reconcile scorer conflicts and award recipients against the log. Require owner confirmation, unique source keys, rollback and export. Test denied access, retry, stale edits, cross-year corrections and clean independent deployment before inviting friends.

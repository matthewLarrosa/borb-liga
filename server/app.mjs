import express from "express";
import cookieParser from "cookie-parser";
import { randomBytes, createHash } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import sharp from "sharp";
import { z } from "zod";
const random = () => randomBytes(32).toString("hex"),
  hash = (s) => createHash("sha256").update(s).digest("hex");
const id = z.int().positive(),
  count = z.int().min(0).max(999),
  game = z.object({
    date: z.iso.date(),
    other: z.tuple([count, count]),
    lines: z
      .array(
        z.object({
          id,
          side: z.union([z.literal(0), z.literal(1)]),
          g: count,
          a: count,
          s: count,
        }),
      )
      .min(2)
      .max(100),
  });
function requireThat(ok, status = 403) {
  if (!ok) throw Object.assign(Error(), { status });
}
export function google(env) {
  const oauth = new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.ORIGIN + "/auth/callback",
  );
  return {
    url: (state) =>
      oauth.generateAuthUrl({
        state,
        scope: ["openid", "email"],
        prompt: "select_account",
      }),
    async verify(code) {
      const { tokens } = await oauth.getToken(code);
      return (
        await oauth.verifyIdToken({
          idToken: tokens.id_token,
          audience: env.GOOGLE_CLIENT_ID,
        })
      ).getPayload();
    },
  };
}
export function createApp(db, env, identity = google(env)) {
  const app = express(),
    origin = env.ORIGIN,
    owner = z.email().parse(env.OWNER_EMAIL).toLowerCase(),
    cookie = {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
    };
  const query = async (sql, ...values) => (await db.query(sql, values)).rows;
  app.disable("x-powered-by");
  app.use(cookieParser());
  app.use((req, res, next) => {
    res.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
    });
    if (req.method !== "GET" && req.get("origin") !== origin)
      return res.sendStatus(403);
    next();
  });
  app.get("/auth/google", (req, res) => {
    const state = random();
    res.cookie("oauth", state, { ...cookie, maxAge: 600000 });
    res.redirect(identity.url(state));
  });
  app.get("/auth/callback", async (req, res) => {
    res.clearCookie("oauth", cookie);
    requireThat(
      req.cookies.oauth &&
        req.cookies.oauth === req.query.state &&
        typeof req.query.code === "string",
    );
    const claims = await identity.verify(req.query.code);
    requireThat(claims?.email_verified === true && claims.sub);
    const email = z.email().parse(claims.email).toLowerCase();
    if (email === owner)
      await query(
        "insert into members(email,role) values ($1,'owner') on conflict do nothing",
        email,
      );
    const [user] = await query(
      "update members set subject=$1 where email=$2 and not revoked and (subject is null or subject=$1) returning email",
      claims.sub,
      email,
    );
    requireThat(user);
    const key = random();
    await query("delete from sessions where expires<=now()");
    await query(
      "insert into sessions(hash,email) values($1,$2)",
      hash(key),
      email,
    );
    res
      .cookie("session", key, { ...cookie, maxAge: 14 * 86400000 })
      .redirect("/league");
  });
  app.use("/api", async (req, res, next) => {
    const [user] = await query(
      "select m.email,m.role,m.player from sessions s join members m using(email) where hash=$1 and not revoked and expires>now()",
      hash(req.cookies.session || ""),
    );
    requireThat(user, 401);
    req.user = user;
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  app.get("/api/export", async (req, res) => {
    requireThat(req.user.role === "owner");
    const [snapshot] = await query(
      `SELECT (SELECT json_agg(p ORDER BY id) FROM players p) AS players, (SELECT json_agg(g ORDER BY id) FROM (SELECT id,body,version,source_key,created FROM games) g) AS games, (SELECT json_agg(r ORDER BY game,version) FROM (SELECT game,version,body,recorded FROM revisions) r) AS revisions`,
    );
    res.attachment("borb-liga-records.json").json({
      format: 1,
      league: env.LEAGUE_NAME || "Borb Liga",
      exported: new Date(),
      players: snapshot.players || [],
      games: snapshot.games || [],
      revisions: snapshot.revisions || [],
    });
  });
  app.get(
    [
      "/sw.js",
      "/icon-180.png",
      "/icon-192.png",
      "/icon-512.png",
      "/manifest.webmanifest",
      "/demo.webmanifest",
    ],
    (req, res) => {
      res.sendFile(req.path.slice(1), { root: process.cwd() + "/dist" });
    },
  );
  app.post("/api/logout", async (req, res) => {
    await query(
      "delete from sessions where hash=$1",
      hash(req.cookies.session),
    );
    res.clearCookie("session", cookie).sendStatus(204);
  });
  app.get("/api/state", async (req, res) => {
    const me = req.user;
    res.json({
      me,
      draftScope: hash("draft:" + me.email + ":" + origin),
      name: env.LEAGUE_NAME || "Borb Liga",
      players: await query(
        "select id,name,player is not null as photo,coalesce(substring(jpeg from 1 for 4)='RIFF'::bytea,false) as framed from players left join photos on player=id order by id",
      ),
      games: await query(
        "select id,body,version from games order by body->>'date' desc, (body->>'sourceNumber')::int desc,created desc,id",
      ),
      members:
        me.role === "owner"
          ? await query(
              "select email,player,role from members where not revoked order by email",
            )
          : [],
    });
  });
  app.post("/api/members", async (req, res) => {
    requireThat(req.user.role === "owner");
    const { email, role, player } = z
      .object({
        email: z.email().toLowerCase(),
        role: z.enum(["admin", "member", "revoke", "owner"]),
        player: id.nullable(),
      })
      .parse(req.body);
    requireThat((email === owner) === (role === "owner"));
    if (role === "revoke") {
      await query(
        "with revoked as (update members set revoked=true,player=null where email=$1 and role!='owner' returning email) delete from sessions where email in (select email from revoked)",
        email,
      );
    } else
      await query(
        "insert into members(email,role,player) values($1,$2,$3) on conflict(email) do update set player=excluded.player,role=excluded.role,revoked=false",
        email,
        role,
        player,
      );
    res.sendStatus(204);
  });
  app.get("/api/photos/:id", async (req, res) => {
    const [r] = await query(
      "select jpeg from photos where player=$1",
      z.coerce.number().int().positive().parse(req.params.id),
    );
    requireThat(r, 404);
    const bytes = Buffer.from(r.jpeg);
    res
      .type(
        bytes.toString("ascii", 0, 4) === "RIFF" ? "image/webp" : "image/jpeg",
      )
      .send(bytes);
  });
  app.use("/api/photos/:id", (req, res, next) => {
    const player = z.coerce.number().int().positive().parse(req.params.id);
    requireThat(req.user.player === player || req.user.role !== "member");
    next();
  });
  app.put(
    "/api/photos/:id",
    express.raw({ type: "image/*", limit: "4mb" }),
    async (req, res) => {
      requireThat(Buffer.isBuffer(req.body), 415);
      const img = sharp(req.body, { limitInputPixels: 26000000 });
      const meta = await img.metadata().catch(() => null);
      requireThat(["jpeg", "png", "webp"].includes(meta?.format), 415);
      // The legacy bytea column holds JPEGs for old clients and pre-framed WebP for new ones.
      const resized = img.rotate().resize(600, 600);
      const bytes = await (
        req.query.framed === "1"
          ? resized.webp({ quality: 88, alphaQuality: 95 })
          : resized.jpeg({ quality: 82 })
      ).toBuffer();
      requireThat(bytes.length <= 500000, 413);
      await query(
        "insert into photos(player,jpeg) values($1,$2) on conflict(player) do update set jpeg=excluded.jpeg",
        req.params.id,
        bytes,
      );
      res.sendStatus(204);
    },
  );
  app.delete("/api/photos/:id", async (req, res) => {
    await query("delete from photos where player=$1", req.params.id);
    res.sendStatus(204);
  });
  app.use("/api", (req, res, next) => {
    requireThat(req.user.role !== "member");
    next();
  });
  app.post("/api/players", async (req, res) => {
    const name = z
      .string()
      .trim()
      .min(1)
      .max(30)
      .regex(/^[\p{L}\p{N} ._-]+$/u)
      .parse(req.body.name);
    res.json(
      (
        await query(
          "insert into players(name) values($1) returning id,name",
          name,
        )
      )[0],
    );
  });
  app.put("/api/games/:id", async (req, res) => {
    const uuid = z.uuid().parse(req.params.id),
      body = game.parse(req.body),
      version = z.int().nonnegative().parse(req.body.version),
      ids = body.lines.map((l) => l.id);
    requireThat(
      body.date <=
        new Intl.DateTimeFormat("sv-SE", {
          timeZone: env.LEAGUE_ZONE || "America/New_York",
        }).format(new Date()) &&
        new Set(body.lines.map((l) => l.side)).size === 2 &&
        new Set(ids).size === ids.length,
      400,
    );
    requireThat(
      (await query("select id from players where id=any($1::int[])", ids))
        .length === ids.length,
      400,
    );
    const [saved] = await query(
      version === 0
        ? `insert into games(id,played,body,author) values($1,$2,$3,$4) on conflict(id) do update set id=excluded.id where games.body=excluded.body and games.author=excluded.author and games.version=1 returning version`
        : `with prior as (select * from games where id=$1 and version=$5 and source_key is null for update), changed as (update games g set played=$2,body=$3,version=g.version+1,updated=now() from prior p where g.id=p.id and g.version=p.version returning p.id,p.version,p.body) insert into revisions(game,version,body,actor) select id,version,body,$4 from changed returning version+1 as version`,
      uuid,
      body.date,
      JSON.stringify(body),
      req.user.email,
      ...(version ? [version] : []),
    );
    requireThat(saved, 409);
    res.json(saved);
  });
  app.get(["/", "/league", "/demo"], (req, res) =>
    res.sendFile("dist/index.html", { root: process.cwd() }),
  );
  app.use((err, req, res, next) => {
    const code =
      err instanceof z.ZodError
        ? 400
        : err.code === "23505"
          ? 409
          : err.code === "23503"
            ? 400
            : err.status || 500;
    res.status(code).send(
      {
        400: "Check the submitted values.",
        401: "Sign in required.",
        403: "Access denied. Ask the owner to grant access.",
        409: "Already linked or changed. Reload and check.",
        413: "Photo too large.",
        415: "Use JPEG, PNG or WebP.",
      }[code] || "Request failed.",
    );
  });
  return app;
}

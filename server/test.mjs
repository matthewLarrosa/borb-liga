import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "./app.mjs";
import request from "supertest";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
const env = {
  ORIGIN: "http://localhost:3000",
  OWNER_EMAIL: "owner@example.org",
};
test("Postgres: allowlist, membership, match persistence, private portraits, corrections and revocation", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const ddl = await readFile("db/001.sql", "utf8");
  await db.exec(ddl);
  await db.exec(ddl);
  const app = createApp(db, env, {
    url: (s) => "/mock?state=" + s,
    verify: async (code) => ({
      email_verified: true,
      email: code + "@example.org",
      sub: code,
    }),
  });
  const login = async (name, status = 302) => {
    const agent = request.agent(app);
    const r = await agent.get("/auth/google");
    await agent
      .get(
        "/auth/callback?code=" + name + "&" + r.headers.location.split("?")[1],
      )
      .expect(status);
    return agent;
  };
  await request(app).get("/api/state").expect(401);
  await login("stranger", 403);
  const owner = await login("owner");
  const post = (a, path, body) =>
    a
      .post("/api/" + path)
      .set("Origin", env.ORIGIN)
      .send(body);
  await owner.post("/api/players").send({ name: "Kit" }).expect(403);
  for (const name of ["Kit", "Ash"])
    await post(owner, "players", { name }).expect(200);
  const grant = { email: "reader@example.org", role: "member", player: 1 };
  await post(owner, "members", grant).expect(204);
  const reader = await login("reader");
  await post(reader, "players", { name: "New" }).expect(403);
  const pic = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "black" },
  })
    .png()
    .toBuffer();
  const upload = (n) =>
    reader
      .put("/api/photos/" + n)
      .set("Origin", env.ORIGIN)
      .type("image/png")
      .send(pic);
  await upload(2).expect(403);
  await upload(1).expect(204);
  await request(app).get("/api/photos/1").expect(401);
  await owner.get("/api/photos/1").expect("Content-Type", /jpeg/).expect(200);
  assert.equal((await owner.get("/api/state")).body.players[0].framed, false);
  const transparent = await sharp({
    create: {
      width: 20,
      height: 20,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .png()
    .toBuffer();
  await reader
    .put("/api/photos/1?framed=1")
    .set("Origin", env.ORIGIN)
    .type("image/png")
    .send(transparent)
    .expect(204);
  const saved = await owner
    .get("/api/photos/1")
    .expect("Content-Type", /webp/)
    .expect(200);
  assert.equal((await sharp(saved.body).raw().toBuffer())[3], 0);
  assert.equal((await owner.get("/api/state")).body.players[0].framed, true);
  const path = "/api/games/" + crypto.randomUUID(),
    g = {
      date: "2025-02-03",
      version: 0,
      other: [0, 0],
      lines: [1, 2].map((id) => ({ id, side: id - 1, g: 0, a: 0, s: 0 })),
    };
  const put = (a, b) => a.put(path).set("Origin", env.ORIGIN).send(b);
  await put(reader, g).expect(403);
  await put(owner, g).expect(200);
  await put(owner, g).expect(200);
  await put(owner, { ...g, other: [1, 0] }).expect(409);
  await put(owner, { ...g, version: 1, other: [1, 0] }).expect(200);
  await put(owner, { ...g, version: 1 }).expect(409);
  const state = (await reader.get("/api/state").expect(200)).body;
  assert.equal(state.games.length, 1);
  assert.equal(state.games[0].version, 2);
  assert.equal(state.players[0].photo, true);
  await reader.get("/api/export").expect(403);
  await request(app).get("/api/export").expect(401);
  const exportFile = await owner
    .get("/api/export")
    .expect("Cache-Control", /no-store/)
    .expect(200);
  const snapshot = JSON.parse(exportFile.text);
  assert.equal(snapshot.games.length, 1);
  assert.equal(snapshot.players.length, 2);
  assert.equal(snapshot.revisions.length, 1);
  assert.doesNotMatch(exportFile.text, /example.org|jpeg|session|subject/);
  assert.equal(state.members.length, 0);
  assert.equal((await db.query("select * from revisions")).rows.length, 1);
  await post(owner, "members", { ...grant, role: "revoke" }).expect(204);
  await reader.get("/api/state").expect(401);
});

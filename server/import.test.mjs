import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { apply, reconcile } from "./import.mjs";
import { readFile } from "node:fs/promises";
test("import is idempotent and rolls back conflicting reruns", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(await readFile("db/001.sql", "utf8"));
  await db.exec(
    "insert into members(email,role) values('owner@example.org','owner')",
  );
  const plan = reconcile(
    {
      "Game Data": [
        { A: "Game" },
        ...["Kit", "Lou"].map((B, i) => ({
          A: "1",
          B,
          C: i ? "Right" : "Left",
          D: "Tie",
          E: "0",
          F: "0",
          G: "0",
          H: String(i),
          I: "0-0",
        })),
      ],
      "Game Log": [{ A: "1", J: "0-0", K: "Lou" }],
      "League Summary": ["Kit", "Lou"].map((A, i) => ({
        A,
        B: "0",
        C: "0",
        D: "1",
        F: "1",
        H: "0",
        J: "0",
        L: "0",
        N: String(i),
      })),
    },
    2026,
  );
  assert.equal(await apply(db, plan), 1);
  assert.equal(await apply(db, plan), 0);
  plan.names.push("Other");
  plan.games[0].lines[0].g = 1;
  await assert.rejects(apply(db, plan), /Conflicting/);
  assert.equal((await db.query("select * from players")).rows.length, 2);
  const saved = (await db.query("select * from games")).rows[0];
  assert.equal(saved.played, null);
  assert.equal(saved.body.date, "2026");
  assert.equal(saved.body.lines[1].historicalAward, true);
});

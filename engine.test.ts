import { tierFor } from "./engine.ts";
import { test } from "node:test";
test("metal editions follow rating boundaries", () => {
  assert.deepEqual([65, 74, 75, 79, 80, 88, 89, 90, 95].map(tierFor), [
    "Bronze",
    "Bronze",
    "Silver",
    "Silver",
    "Gold",
    "Gold",
    "Gold",
    "Platinum",
    "Platinum",
  ]);
});
import assert from "node:assert/strict";
import { shuffle, result, stats, card, type Game } from "./engine.ts";
const game: Game = {
  date: "2026-01-01",
  other: [0, 0],
  lines: [0, 1, 2, 3, 4].map((id) => ({
    id,
    side: +(id >= 2),
    g: id === 0 ? 3 : 0,
    a: 0,
    s: 0,
  })),
};
test("uneven remixes retain the roster exactly once", () => {
  for (let n = 2; n < 30; n++) {
    const ids = Array.from({ length: n }, (_, i) => i),
      r = shuffle(ids);
    assert.deepEqual(new Set(r.map((x) => x.id)), new Set(ids));
    assert.equal(r.filter((x) => !x.side).length, Math.ceil(n / 2));
  }
});
test("scores, diminishing returns and corrections", () => {
  const r = result(game);
  assert.deepEqual(r.score, [3, 0]);
  assert.equal(r.players[0].impact, 15);
  assert.equal(r.players[0].motm, true);
  assert.equal(stats([game], 1, 0).w, 1);
  assert.equal(stats([game], 1, 2).n, 0);
  assert.equal(stats([{ ...game, other: [0, 3] }], 1, 0).d, 1);
});
test("invalid data", () => {
  assert.throws(() =>
    result({ ...game, lines: [...game.lines, game.lines[0]] }),
  );
  assert.throws(() => result({ ...game, other: [0, -1] }));
  assert.throws(() => shuffle([1]));
});
test("shared award, eligibility and no award on blanks", () => {
  const g = structuredClone(game);
  g.lines[0].g = 0;
  assert.ok(result(g).players.every((p) => !p.motm));
  g.lines[1].g = g.lines[0].g = 1;
  assert.equal(result(g).players.filter((x) => x.motm).length, 2);
  const league = g.lines.map((l) => stats(Array(5).fill(g), l.id));
  assert.equal(card(stats([g], 0), league), null);
  assert.ok(card(league[0], league)!.ovr > card(league[3], league)!.ovr);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { result, stats, card, type Game } from "./engine.ts";
import { shared, group, history } from "./analytics.ts";
import { balanced, combinations, rolling, uneven, recap } from "./season.ts";
const fixture = (t: number[]): Game => ({
  date: "2026",
  other: [0, 0],
  lines: t.map((side, id) => ({ side, id, g: id === 0 ? 3 : 1, s: id, a: 0 })),
});
const together = fixture([0, 0, 1, 1, 1]),
  apart = fixture([0, 1, 0, 1, 1]);
test("rivals and teammates are disjoint and groups exclude absent players", () => {
  const games = [together, apart];
  assert.deepEqual(shared(games, [0, 1]), [together]);
  assert.deepEqual(shared(games, [0, 1], true), [apart]);
  assert.equal(shared(games, [0, 0]).length, 0);
  assert.equal(shared(games, [0, 1, 9]).length, 0);
  const trio = group(games, [2, 3, 4]);
  assert.equal(trio.matches.length, 1);
  assert.equal(trio.g, 3);
  assert.equal(trio.s, 9);
  assert.equal(trio.members[0].l, 1);
});
test("historical awards override impact and trend snapshots exclude future games", () => {
  const g = structuredClone(together);
  g.lines.forEach((l) => (l.historicalAward = l.id === 4));
  assert.deepEqual(
    result(g)
      .players.filter((x) => x.motm)
      .map((x) => x.id),
    [4],
  );
  const ids = [0, 1, 2, 3, 4],
    games = [g, ...Array(5).fill(apart)];
  const h = history(games, 0, ids);
  assert.equal(h.best, 6);
  assert.equal(h.hats, 6);
  assert.equal(h.samples[3].ovr, null);
  const peers = ids.map((i) => stats(games.slice(1), i));
  assert.equal(h.samples[4].ovr, card(peers[0], peers)?.ovr);
  assert.equal(history([], 0, ids).best, 0);
});
test("period calculations and single-day recap", () => {
  const a = { ...together, date: "2026-01-02" },
    b = { ...apart, date: "2026-01-03" };
  assert.equal(uneven([a, b]).w, 2);
  assert.equal(uneven([{ ...a, other: [0, 1] }]).d, 1);
  assert.equal(combinations([a, b], 2).length, 0);
  assert.equal(combinations([a, b], 2, 2)[0].p.n, 2);
  assert.deepEqual(rolling([1, 2, 3, 4, 5, 6]), [1, 1.5, 2, 2.5, 3, 4]);
  const day = recap([b, a], ["A", "B", "C", "D", "E"], a.date);
  assert.equal(day.goals, 7);
  assert.deepEqual(day.day, [a]);
  assert.match(day.rows[0][1], /^A /);
});
test("balanced shuffle preserves sizes and starts with empty lines", () => {
  const lines = balanced([0, 1, 2, 3, 4], 2, [70, 80, 90, 75, null]);
  assert.deepEqual(lines.map((l) => l.id).sort(), [0, 1, 2, 3, 4]);
  assert.equal(lines.filter((l) => l.side === 0).length, 2);
  assert.ok(lines.every((l) => !l.s && !l.g && !l.a));
});

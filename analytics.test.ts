import { test } from "node:test";
import assert from "node:assert/strict";
import { result, stats, card, type Game } from "./engine.ts";
import { shared, group, history } from "./analytics.ts";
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

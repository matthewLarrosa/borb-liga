import { card, stats, result, type Game } from "./engine.ts";
export function shared(games: Game[], ids: number[], against = false) {
  if (
    new Set(ids).size !== ids.length ||
    ids.length < 2 ||
    (against && ids.length !== 2)
  )
    return [];
  return games.filter((g) => {
    const sides = ids.map((id) => g.lines.find((l) => l.id === id)?.side);
    return (
      !sides.includes(undefined) && new Set(sides).size === (against ? 2 : 1)
    );
  });
}
export function group(games: Game[], ids: number[]) {
  const matches = shared(games, ids),
    members = ids.map((id) => stats(matches, id)),
    sum = (k: "g" | "a" | "s" | "m") => members.reduce((n, p) => n + p[k], 0);
  return {
    matches,
    members,
    g: sum("g"),
    a: sum("a"),
    s: sum("s"),
    m: sum("m"),
  };
}
export function history(games: Game[], id: number, ids: number[], limit = 24) {
  const apps = games
    .flatMap((g, index) => {
      const p = result(g).players.find((l) => l.id === id);
      return p ? [{ ...p, index }] : [];
    })
    .reverse();
  let streak = 0,
    best = 0;
  for (const p of apps) {
    streak = p.outcome === "W" ? streak + 1 : 0;
    best = Math.max(streak, best);
  }
  const peak = (k: "g" | "a" | "s") =>
    apps.reduce((n, p) => Math.max(n, p[k]), 0);
  const samples = apps.slice(-limit).map((p) => {
    const snapshot = games.slice(p.index),
      peers = ids.map((i) => stats(snapshot, i));
    return {
      ...p,
      ovr:
        card(
          peers.find((x) => x.id === id)!,
          peers,
        )?.ovr ?? null,
    };
  });
  return {
    samples,
    best,
    goals: peak("g"),
    assists: peak("a"),
    saves: peak("s"),
    hats: apps.filter((x) => x.g >= 3).length,
    shutouts: apps.filter((x) => result(games[x.index]).score[1 - x.side] === 0)
      .length,
  };
}
export function stamp(g: Game) {
  return g.sourceNumber ? `${g.date} · #${g.sourceNumber}` : g.date;
}

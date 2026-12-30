import { card, stats, result, shuffle, type Game } from "./engine.ts";
export type Player = ReturnType<typeof stats>;
export const rate = (p: Player) =>
  p.n ? `${Math.round((100 * p.w) / p.n)}%` : "—";
export const record = (p: Player) => `${p.w}–${p.d}–${p.l}`;
export const pool = (games: Game[], ids: number[]) =>
  ids.map((id) => stats(games, id));
export function ratings(games: Game[], ids: number[]) {
  const ps = pool(games, ids);
  return ps.map((p) => card(p, ps));
}
export function balanced(
  ids: number[],
  size: number,
  ratings: (number | null)[],
) {
  const known = ratings.filter((r): r is number => r !== null);
  const base = known.reduce((a, b) => a + b, 0) / (known.length || 1);
  const gap = (lines: Game["lines"]) => {
    const sum = [0, 0];
    for (const l of lines) sum[l.side] += ratings[l.id] ?? base;
    return Math.abs(sum[0] / size - sum[1] / (ids.length - size));
  };
  let best = shuffle(ids, size),
    diff = gap(best);
  for (let i = 0; i < 240 && diff > 0; i++) {
    const attempt = shuffle(ids, size),
      delta = gap(attempt);
    if (delta < diff) {
      best = attempt;
      diff = delta;
    }
  }
  return best;
}
export function format(g: Game) {
  const a = g.lines.filter((l) => !l.side).length,
    b = g.lines.length - a;
  return {
    label: `${Math.min(a, b)}v${Math.max(a, b)}`,
    short: a === b ? -1 : +(a > b),
  };
}
export const total = (g: Game) => result(g).score.reduce((a, b) => a + b, 0);
export function uneven(games: Game[]) {
  const short = games.filter((g) => format(g).short >= 0);
  let w = 0,
    d = 0;
  for (const g of short) {
    const s = result(g).score,
      i = format(g).short;
    w += +(s[i] > s[1 - i]);
    d += +(s[0] === s[1]);
  }
  return { short, w, d, l: short.length - w - d };
}
export function combinations(
  games: Game[],
  size: 2 | 3 | "team",
  min = 5,
  shortOnly = false,
) {
  const map = new Map<string, { ids: number[]; matches: Game[] }>();
  for (const g of games)
    for (const side of [0, 1]) {
      if (shortOnly && side !== format(g).short) continue;
      const team = g.lines
        .filter((l) => l.side === side)
        .map((l) => l.id)
        .sort((a, b) => a - b);
      function add(ids: number[]) {
        const key = ids.join(",");
        if (!map.has(key)) map.set(key, { ids, matches: [] });
        map.get(key)!.matches.push(g);
      }
      if (size === "team") {
        add(team);
        continue;
      }
      for (let i = 0; i < team.length; i++)
        for (let j = i + 1; j < team.length; j++)
          if (size === 2) add([team[i], team[j]]);
          else
            for (let k = j + 1; k < team.length; k++)
              add([team[i], team[j], team[k]]);
    }
  return [...map.values()]
    .filter((x) => x.matches.length >= min)
    .map((x) => ({ ...x, p: stats(x.matches, x.ids[0]) }))
    .sort((a, b) => b.p.w / b.p.n - a.p.w / a.p.n || b.p.n - a.p.n);
}
export function rolling(values: number[], span = 5) {
  return values.map((_, i) => {
    const part = values.slice(Math.max(0, i - span + 1), i + 1);
    return part.reduce((s, n) => s + n, 0) / part.length;
  });
}
export function around(games: Game[], names: string[]) {
  if (!games.length) return "";
  const { short, w, d, l } = uneven(games),
    pair = combinations(games, 2)[0],
    lines: string[] = [];
  if (short.length)
    lines.push(
      `Outnumbered sides went <b>${w}–${d}–${l}</b> (W–D–L) across ${short.length} games.`,
    );
  if (pair)
    lines.push(
      `<b>${pair.ids.map((i) => names[i]).join(" + ")}</b> won ${pair.p.w} of ${pair.p.n} games together.`,
    );
  const top = games.reduce((a, b) => (total(a) >= total(b) ? a : b));
  lines.push(
    `Highest combined score: <b>${total(top)} goals</b> · ${top.date}.`,
  );
  return `<section class="roundup"><small>Around the Liga</small>${lines.map((t) => `<p>${t}</p>`).join("")}<button class="plain" data-cmd="leagueStats">Explore league stats ›</button></section>`;
}
export function recap(scope: Game[], names: string[], date: string) {
  const day = scope.filter((g) => g.date === date),
    ids = names.map((_, i) => i),
    players = pool(day, ids).filter((p) => p.n);
  const before = ratings(
      scope.filter((g) => g.date < date),
      ids,
    ),
    after = ratings(
      scope.filter((g) => g.date <= date),
      ids,
    );
  const impact = day.flatMap((g) => result(g).players);
  function leaders(f: (p: Player) => number, suffix: string) {
    const best = Math.max(...players.map(f));
    return best > 0
      ? players
          .filter((p) => f(p) === best)
          .map((p) => names[p.id])
          .join(" / ") + `   ·   ${best}${suffix}`
      : "—";
  }
  const pairs = combinations(day, 2, 1).sort(
      (a, b) => b.p.w - a.p.w || b.p.w / b.p.n - a.p.w / a.p.n,
    ),
    best = pairs[0];
  return {
    day,
    goals: day.reduce((n, g) => n + total(g), 0),
    rows: [
      [
        "Matchday MVP",
        leaders(
          (p) =>
            impact
              .filter((l) => l.id === p.id)
              .reduce((s, l) => s + l.impact, 0),
          " impact",
        ),
      ],
      ["Top scorer", leaders((p) => p.g, " G")],
      ["Playmaker", leaders((p) => p.a, " A")],
      ["Most saves", leaders((p) => p.s, " S")],
      ["Most wins", leaders((p) => p.w, " W")],
      [
        "Biggest OVR gain",
        leaders(
          (p) =>
            before[p.id] && after[p.id]
              ? after[p.id]!.ovr - before[p.id]!.ovr
              : 0,
          " OVR",
        ),
      ],
      [
        "Winning pairs",
        best?.p.w
          ? pairs
              .filter((x) => x.p.w === best.p.w && x.p.n === best.p.n)
              .map((x) => x.ids.map((i) => names[i]).join(" + "))
              .join(" / ") + ` · ${best.p.w}/${best.p.n}`
          : "—",
      ],
    ],
  };
}

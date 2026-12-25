export function tierFor(
  ovr: number,
): "Gold" | "Silver" | "Bronze" | "Platinum" {
  return ovr >= 90
    ? "Platinum"
    : ovr >= 80
      ? "Gold"
      : ovr >= 75
        ? "Silver"
        : "Bronze";
}
export type Line = {
  id: number;
  side: number;
  g: number;
  a: number;
  s: number;
  historicalAward?: boolean;
};
export type Game = {
  date: string;
  sourceNumber?: number;
  lines: Line[];
  other: [number, number];
};
export function shuffle(ids: number[], size = Math.ceil(ids.length / 2)) {
  if (
    new Set(ids).size !== ids.length ||
    !Number.isInteger(size) ||
    size < 1 ||
    size >= ids.length
  )
    throw Error("Choose two nonempty sides");
  const order = ids.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((id, i) => ({
    id,
    side: i < size ? 0 : 1,
    g: 0,
    a: 0,
    s: 0,
  }));
}
export function result({ lines, other }: Game) {
  if (
    new Set(lines.map((x) => x.id)).size !== lines.length ||
    ![0, 1].every((i) => lines.some((x) => x.side === i)) ||
    lines.some((x) => ![0, 1].includes(x.side)) ||
    ![...other, ...lines.flatMap((x) => [x.g, x.a, x.s])].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("Check teams and counts");
  const score = other.slice();
  for (const x of lines) score[x.side] += x.g;
  const players = lines.map((x) => {
    const { g, a, s, side } = x,
      diff = score[side] - score[1 - side],
      outcome = diff > 0 ? "W" : diff < 0 ? "L" : "D";
    const impact =
      3 * g +
      2 * Math.min(g, 2) +
      1.5 * (a + Math.min(2, a)) +
      0.5 * (s + Math.min(6, s)) +
      (diff > 0 ? 2 : diff === 0 ? 1 : 0);
    return { ...x, outcome, impact };
  });
  const best = Math.max(...players.map((x) => x.impact));
  return {
    score,
    players: players.map((x) => ({
      ...x,
      motm: x.historicalAward ?? (x.impact === best && best > 2),
    })),
  };
}
export function stats(games: Game[], id: number, mate?: number) {
  const rows = games.flatMap((game) =>
    result(game).players.filter(
      (r) =>
        r.id === id &&
        (mate === undefined ||
          game.lines.some((m) => m.id === mate && r.side === m.side)),
    ),
  );
  const n = rows.length,
    avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1),
    sum = (k: "g" | "s" | "a") => rows.reduce((a, r) => a + r[k], 0),
    count = (o: string) => rows.filter((r) => r.outcome === o).length,
    contrib = (o: string) =>
      avg(rows.filter((r) => r.outcome === o).map((r) => r.g + r.a)),
    freq = (k: "g" | "s" | "a") => rows.filter((r) => r[k]).length / (n || 1);
  const w = count("W"),
    d = count("D"),
    l = count("L"),
    g = sum("g"),
    a = sum("a"),
    s = sum("s"),
    m = rows.filter((r) => r.motm).length;
  return {
    id,
    n,
    w,
    d,
    l,
    g,
    a,
    s,
    m,
    form: rows.map((r) => r.outcome),
    gf: freq("g"),
    sf: freq("s"),
    af: freq("a"),
    any: rows.filter((r) => r.g + r.a + r.s).length / (n || 1),
    lift: Math.max(0, contrib("W") - contrib("L")),
  };
}
type Stats = ReturnType<typeof stats>;
export function card(p: Stats, all: Stats[]) {
  const peers = all.filter((x) => x.n >= 5);
  if (p.n < 5 || peers.length < 2) return null;
  const rank = (f: (r: Stats) => number) => {
    const values = peers.map(f);
    return (
      (values.filter((v) => v < f(p)).length +
        (values.filter((v) => v === f(p)).length - 1) / 2) /
      (values.length - 1)
    );
  };
  const scale = (v: number) => Math.round(65 + 30 * v);
  const sco = Math.min(
    95,
    Math.round(
      65 +
        32 *
          (0.35 * rank((x) => x.g / x.n) +
            0.45 * rank((x) => x.g) +
            0.2 * p.gf),
    ),
  );
  const skill = (k: "a" | "s", freq: number) =>
    scale(
      0.65 * rank((x) => x[k] / x.n) + 0.3 * rank((x) => x[k]) + 0.05 * freq,
    );
  const def = skill("s", p.sf),
    cre = skill("a", p.af),
    win = scale(
      0.6 * rank((x) => x.w / x.n) +
        0.25 * rank((x) => x.w) +
        0.15 * rank((x) => (x.w + x.d) / x.n),
    ),
    imp = scale(
      0.55 * rank((x) => (x.g + x.a) / x.n) +
        0.3 * rank((x) => x.lift) +
        0.15 * rank((x) => x.m / x.n),
    );
  const skills = [
    [sco, p.gf],
    [def, p.sf],
    [cre, p.af],
  ].sort((a, b) => b[0] - a[0]);
  const cons = scale(0.5 * skills[0][1] + 0.25 * skills[1][1] + 0.25 * p.any);
  const attrs = {
    SCO: sco,
    DEF: def,
    WIN: win,
    IMP: imp,
    CRE: cre,
    CONS: cons,
  };
  const ranked = Object.entries(attrs).sort((a, b) => b[1] - a[1]);
  const raw =
    0.2 * (sco + imp) +
    0.15 * (def + win + cre + cons) +
    Math.max(0, Math.min(2.5, 0.3 * ((ranked[0][1] + ranked[1][1]) / 2 - 80)));
  const ovr = Math.min(95, Math.round(65 + 30 * ((raw - 65) / 30) ** 0.7));
  const top = ranked[0][0];
  return {
    attrs,
    ovr,
    top,
    tier: tierFor(ovr),
    role: (
      {
        SCO: "Clinical finisher",
        DEF: "Shot stopper",
        WIN: "Winner",
        IMP: "Game changer",
        CRE: "Playmaker",
        CONS: "Reliable regular",
      } as Record<string, string>
    )[top],
  };
}

import { card, result, stats, tierFor, type Game } from "./engine.ts";
import { history, stamp } from "./analytics.ts";
import { pool, ratings, rolling, type Player } from "./season.ts";
export const action = (label: string, cmd: string, on = false) =>
  `<button data-cmd="${cmd}" aria-pressed="${on}" class="${on ? "on" : ""}">${label}</button>`;
const metrics = {
  g: "Goals",
  a: "Assists",
  s: "Saves",
  ga: "G+A",
  impact: "Impact",
  win: "Win %",
};
export type Metric = keyof typeof metrics;
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export function trends(
  scope: Game[],
  games: Game[],
  names: string[],
  id: number,
  metric: Metric,
  range: number,
  peer: number,
  h: ReturnType<typeof history>,
) {
  const ids = names.map((_, i) => i),
    samples = h.samples.slice(-range),
    n = samples.length;
  if (!n) return "";
  const vals = h.samples.map((p) =>
      metric === "win"
        ? +(p.outcome === "W") * 100
        : metric === "ga"
          ? p.g + p.a
          : p[metric],
    ),
    avg = rolling(vals).slice(-n),
    values = vals.slice(-n),
    ovr = samples.map((p) => p.ovr),
    rated = ovr.filter((v): v is number => v != null);
  const rivals =
    peer < 0
      ? []
      : samples.map(
          (p) => ratings(scope.slice(p.index), ids)[peer]?.ovr ?? null,
        );
  const x = (i: number) => (n === 1 ? 180 : 22 + (316 * i) / (n - 1));
  function plot(rating: boolean) {
    const lo = rating ? 65 : 0,
      hi = rating ? 95 : Math.max(1, ...values, ...avg),
      y = (v: number) => 124 - (104 * (v - lo)) / (hi - lo);
    const line = (arr: (number | null)[], dash = false) =>
      `<polyline stroke="${dash ? "var(--muted)" : "var(--accent)"}" stroke-width="2.2" ${dash ? 'stroke-dasharray="5 4"' : ""} fill="none" points="${arr.map((v, i) => (v === null ? "" : `${x(i)},${y(v)}`)).join(" ")}"/>`;
    const overlay = rating
      ? [
          [65, 75, "#b67546"],
          [75, 80, "#929daf"],
          [80, 90, "#d4a323"],
          [90, 95, "#709ee7"],
        ]
          .map(
            ([a, b, c]) =>
              `<rect x="0" y="${y(+b)}" width="360" height="${y(+a) - y(+b)}" fill="${c}" opacity=".17"/>`,
          )
          .join("")
      : "";
    const rows = samples
      .map((p, i) => {
        const g = scope[p.index];
        return `<button class="readout" data-cmd="game ${games.indexOf(g)}" ${i === n - 1 ? "" : "hidden"}><span>${stamp(g)} · ${p.outcome}${p.motm ? " ★" : ""}</span><b>${rating ? (p.ovr === null ? "Unrated" : `${p.ovr} ${tierFor(p.ovr)}`) + (peer >= 0 ? ` / ${rivals[i] ?? "–"}` : "") : `${values[i]} · Avg ${avg[i].toFixed(1)}`} ›</b></button>`;
      })
      .join("");
    return `<div class="plot"><div class="plotarea"><svg class="chart" viewBox="0 0 360 146" aria-hidden="true">${overlay}${[hi, lo].map((v) => `<path d="M0 ${y(v)}h360" stroke="var(--line)"/><text x="0" y="${y(v) - 3}" fill="currentColor" font-size="10">${v}</text>`).join("")}${rating ? line(rivals, true) + line(ovr) : values.map((v, i) => `<path stroke="var(--muted)" opacity=".45" stroke-width="${Math.min(22, 210 / n)}" d="M${x(i)} 124V${y(v)}"/>`).join("") + line(avg)}${samples
      .map((p, i) => {
        const v = rating ? p.ovr : avg[i];
        return `${v === null ? "" : `<circle cx="${x(i)}" cy="${y(v)}" r="${n > 25 ? 2 : 3}" fill="var(--accent)"/>`}${p.motm ? `<text x="${x(i)}" y="138" font-size="10" text-anchor="middle" fill="currentColor">★</text>` : ""}`;
      })
      .join(
        "",
      )}<path class="cursor" stroke="currentColor" stroke-dasharray="2 2" d="M0 10v116" transform="translate(${x(n - 1)} 0)"/></svg><input type="range" aria-label="Inspect ${rating ? "rating" : metrics[metric]} by game" min="0" max="${n - 1}" value="${n - 1}"/></div>${rows}</div>`;
  }
  const latest = rated.at(-1),
    delta = latest === undefined ? 0 : latest - rated[0],
    next = [75, 80, 90].find((v) => latest !== undefined && latest < v);
  const changes = samples.flatMap((p, i) => {
    const prev = samples[i - 1]?.ovr;
    return p.ovr && prev && tierFor(prev) !== tierFor(p.ovr)
      ? [`${stamp(scope[p.index])} · ${tierFor(p.ovr)}`]
      : [];
  });
  return `<section><div class="split"><h2>Progression</h2><select id="window" aria-label="Appearances">${[5, 10, 20, 0].map((v) => `<option value="${v}" ${range === v ? "selected" : ""}>${v ? "Last " + v : "Full period"}</option>`).join("")}</select></div><p>${n} appearances · drag to inspect, tap result to open. ★ MOTM</p><div class="bar"><b>OVR</b><select aria-label="Overlay rating" id="overlay"><option value="-1">Solo</option>${ids
    .filter((i) => i !== id)
    .map(
      (i) =>
        `<option value="${i}" ${i === peer ? "selected" : ""}>vs ${names[i]}</option>`,
    )
    .join(
      "",
    )}</select></div>${rated.length ? `<p>High ${Math.max(...rated)} · Low ${Math.min(...rated)} · ${delta > 0 ? "+" : ""}${delta} OVR${next ? ` · ${next - latest!} to ${tierFor(next)}` : ""}</p>` : "<p>Ratings need five games and two eligible players.</p>"}${plot(true)}<p class="muted">Bronze 65 · Silver 75 · Gold 80 · Platinum 90${peer >= 0 ? `<br>Dashed: ${names[peer]} at each of ${names[id]}’s games` : ""}</p>${changes.length ? `<details><summary>Tier changes</summary>${changes.map((c) => `<p>${c}</p>`).join("")}</details>` : ""}</section><section><h2>Match form</h2><div class="bar">${(Object.keys(metrics) as Metric[]).map((k) => action(metrics[k], "trend " + k, k === metric)).join("")}</div><p>${metrics[metric]} per game · line: trailing 5 appearances</p>${plot(false)}<p class="muted">${samples.map((p) => p.outcome).join(" · ")} &nbsp; Oldest first</p></section>`;
}
export function bindPlots(root: HTMLElement) {
  for (const slider of root.querySelectorAll<HTMLInputElement>(".plot input")) {
    const plot = slider.closest(".plot")!,
      rows = plot.querySelectorAll<HTMLButtonElement>(".readout");
    function show() {
      const i = slider.valueAsNumber;
      rows.forEach((r, j) => (r.hidden = i !== j));
      slider.setAttribute("aria-valuetext", rows[i].innerText);
      plot
        .querySelector(".cursor")!
        .setAttribute(
          "transform",
          `translate(${rows.length === 1 ? 180 : 22 + (316 * i) / (rows.length - 1)} 0)`,
        );
    }
    slider.oninput = show;
    show();
  }
}
export function radar(
  scope: Game[],
  names: string[],
  id: number,
  peer: number,
  mode: string,
) {
  const ids = names.map((_, i) => i),
    rs = ratings(scope, ids),
    mine = rs[id],
    eligible = rs.filter((r) => r !== null);
  if (!mine)
    return "<section><h2>Player DNA</h2><p>Needs five appearances and two eligible players.</p></section>";
  const keys = Object.keys(mine.attrs) as (keyof typeof mine.attrs)[],
    values = keys.map((k) => mine.attrs[k]),
    prior = scope
      .map((g, i) => (g.lines.some((l) => l.id === id) ? i : -1))
      .filter((i) => i >= 0)[4];
  const other =
    mode === "Previous"
      ? prior != null
        ? ratings(scope.slice(prior + 1), ids)[id]
        : null
      : rs[peer];
  const ref =
    mode === "Average"
      ? keys.map((k) => Math.round(mean(eligible.map((r) => r.attrs[k]))))
      : other
        ? keys.map((k) => other.attrs[k])
        : null;
  const xy = (i: number, r: number) => [
    165 + r * Math.sin((Math.PI * i) / 3),
    143 - r * Math.cos((Math.PI * i) / 3),
  ];
  const shape = (v: number[], color: string, opacity: number) =>
    `<polygon points="${v.map((a, i) => xy(i, (a - 60) * 2.75).join(",")).join(" ")}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="1.6"/>`;
  return `<section><h2>Player DNA</h2><div class="bar">${["Average", "Player", "Previous"].map((k) => action(k, "dna " + k, mode === k)).join("")}</div><p><b style="color:var(--accent)">${names[id]}</b> / ${mode === "Average" ? "Rated league average" : mode === "Previous" ? "Five appearances ago" : names[peer]}</p>${!ref ? "<p>Not enough comparison games yet.</p>" : ""}<svg class="dna" viewBox="0 0 330 292" role="img" aria-label="Player attributes">${[
    70, 80, 90, 95,
  ]
    .map((v) =>
      shape(
        keys.map(() => v),
        "var(--line)",
        0,
      ),
    )
    .join(
      "",
    )}${ref ? shape(ref, "var(--muted)", 0.1) : ""}${shape(values, "var(--accent)", 0.18)}${keys
    .map((k, i) => {
      const [x, y] = xy(i, 123);
      return `<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" font-size="12">${k}<tspan x="${x}" dy="14">${values[i]} / ${ref?.[i] ?? "–"}</tspan></text>`;
    })
    .join(
      "",
    )}</svg><p class="muted">60–95 scale · DEF uses saves, not tackles or positioning.</p></section>`;
}
const axes = [
  ["Assists / game", "Goals / game"],
  ["Goals / game", "Win %"],
  ["Saves / game", "Win %"],
  ["Consistency", "Impact"],
  ["G+A / game", "MOTM %"],
];
export function scatter(
  ps: Player[],
  names: string[],
  axis: number,
  photos: Map<number, string>,
) {
  const points = ps
    .filter((p) => p.n >= 5)
    .flatMap((p) => {
      const a = card(p, ps)?.attrs;
      if (!a) return [];
      const win = (100 * p.w) / p.n;
      const [x, y] = [
        [p.a / p.n, p.g / p.n],
        [p.g / p.n, win],
        [p.s / p.n, win],
        [a.CONS, a.IMP],
        [(p.g + p.a) / p.n, (100 * p.m) / p.n],
      ][axis];
      return [{ x, y, p }];
    });
  if (!points.length)
    return "<p>Scatter plots need two players with five games.</p>";
  const span = (k: "x" | "y") => {
    const v = points.map((t) => t[k]);
    const lo = axis === 3 ? 60 : 0,
      hi = Math.max(lo + 1, ...v);
    return {
      pos: (n: number) => 8 + (84 * (n - lo)) / (hi - lo),
      avg: mean(v),
    };
  };
  const X = span("x"),
    Y = span("y");
  const above = points
    .filter(({ x, y }) => x > X.avg && y > Y.avg)
    .map(({ p }) => names[p.id]);
  const summary = above.length
    ? `<p>Above both averages: <b>${above.join(", ")}</b>.</p>`
    : "";
  return `<section><div class="split"><h2>League map</h2><select id="axes" aria-label="Chart axes">${axes.map((a, i) => `<option value="${i}" ${axis === i ? "selected" : ""}>${a.join(" × ")}</option>`).join("")}</select></div><p>↑ ${axes[axis][1]} &nbsp; · &nbsp; ${axes[axis][0]} →</p><div class="mapplot"><i style="left:${X.pos(X.avg)}%"></i><i style="bottom:${Y.pos(Y.avg)}%"></i>${points.map(({ x, y, p }) => `<button data-cmd="card ${p.id}" aria-label="${names[p.id]} · ${x.toFixed(2)}, ${y.toFixed(2)}" style="left:${X.pos(x)}%;bottom:${Y.pos(y)}%;--dot:${23 + 17 * Math.sqrt(p.n / Math.max(...points.map((t) => t.p.n)))}px">${photos.has(p.id) ? `<img alt="" src="${photos.get(p.id)}">` : names[p.id].slice(0, 2)}</button>`).join("")}</div><p class="muted">Dashed averages: ${X.avg.toFixed(2)} × ${Y.avg.toFixed(2)} · size = appearances · 5+ GP</p>${summary}<details><summary>All plotted players</summary>${points.map(({ x, y, p }) => `<button class="list" data-cmd="card ${p.id}">${names[p.id]} · ${p.n} GP <b class="tail">${x.toFixed(2)} × ${y.toFixed(2)}</b></button>`).join("")}</details></section>`;
}

import { group, history, shared, stamp } from "./analytics.ts";
import { stats, card, type Game } from "./engine.ts";
type P = ReturnType<typeof stats>;
const percent = (p: P) => (p.n ? Math.round((100 * p.w) / p.n) + "%" : "—"),
  per = (n: number, d: number) => (d ? (n / d).toFixed(2) : "—");
const action = (label: string, cmd: string, on = false) =>
  `<button data-cmd="${cmd}" aria-pressed="${on}" class="${on ? "on" : ""}">${label}</button>`;
const tiles = (values: Record<string, number | string>) =>
  `<div class="totals">${Object.entries(values)
    .map(([k, v]) => `<div><strong>${v}</strong><small>${k}</small></div>`)
    .join("")}</div>`;
function trend(points: (number | null)[], label: string, scale = false) {
  const nums = points.filter((n): n is number => n !== null);
  if (!nums.length)
    return `<p>No ${label} yet. Ratings require five games and two eligible players.</p>`;
  const low = scale ? 65 : 0,
    high = scale ? 95 : Math.max(1, ...nums);
  const x = (i: number) => 12 + (416 * i) / Math.max(1, points.length - 1),
    y = (v: number) => 98 - (86 * (v - low)) / (high - low);
  return `<div class="split"><h2>${label}</h2><b>Latest: ${nums.at(-1)}</b></div><svg class="chart" viewBox="0 0 440 110" role="img" aria-label="${label} oldest to newest: ${points.map((v) => v ?? "unrated").join(", ")}">${[12, 55, 98].map((v) => `<path d="M0 ${v}H440" stroke="var(--line)"/>`).join("")}<polyline stroke="var(--accent)" stroke-width="2" fill="none" points="${points.map((v, i) => (v === null ? "" : `${x(i)},${y(v)}`)).join(" ")}"/>${points.map((v, i) => (v === null ? "" : `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--accent)"><title>${v}</title></circle>`)).join("")}</svg><p class="muted">Oldest to newest · Scale ${low}–${high}</p>`;
}
export class Insights {
  tab = "Form";
  peer = 1;
  mode = "Together";
  extra: number[] = [];
  metric: "g" | "a" | "s" = "g";
  change(cmd: string, arg: string) {
    if (cmd === "panel") this.tab = arg;
    if (cmd === "pair") this.mode = arg;
    if (cmd === "trend") this.metric = arg as typeof this.metric;
    if (cmd === "group") {
      const id = +arg;
      this.extra = this.extra.includes(id)
        ? this.extra.filter((v) => v !== id)
        : [...this.extra, id];
    }
  }
  display(
    names: string[],
    id: number,
    games: Game[],
    scope: Game[],
    season: string,
    list: (g: Game) => string,
  ) {
    const ids = names.map((_, i) => i),
      others = ids.filter((i) => i !== id);
    if (this.peer === id) this.peer = others[0] ?? -1;
    const b = this.peer;
    const select = (key: string, value: number, options: number[]) =>
      `<select aria-label="${key === "who" ? "Player" : "Compare player"}" id="${key}">${options.map((i) => `<option value="${i}" ${i === value ? "selected" : ""}>${names[i]}</option>`).join("")}</select>`;
    const hub = `<div class="split"><h1>Stats</h1>${select("who", id, ids)}</div><div class="bar">${["Form", "Compare", "Groups", "Archive"].map((t) => action(t, "panel " + t, this.tab === t)).join("")}</div>`;
    const sheets = (matches: Game[]) =>
      `<section><h2>Included games</h2>${matches.map(list).join("") || "<p>No matching games in this period.</p>"}</section>`;
    if (this.tab === "Archive") {
      const years = [
        ...new Set(
          games
            .filter((g) => g.lines.some((l) => l.id === id))
            .map((g) => g.date.slice(0, 4)),
        ),
      ]
        .sort()
        .reverse();
      return (
        hub +
        `<p>Every season for ${names[id]}, regardless of the filter. Open a year to export its card.</p><div class="archive">${years.map((y) => `<button class="plain" data-cmd="year ${y}"><canvas data-id="${id}" data-year="${y}"></canvas>${y} season</button>`).join("") || "No appearances yet."}</div>`
      );
    }
    if (this.tab === "Form") {
      const p = stats(scope, id),
        h = history(scope, id, ids);
      if (!p.n) return hub + "<p>No appearances in this period.</p>";
      const next = [5, 10, 25, 50, 100, 250, 500].find((t) => t > p.n);
      const peers = ids.map((i) => stats(scope, i));
      const current = card(p, peers);
      return (
        hub +
        `<section><div class="split"><h2>${names[id]}</h2><small>${season || "Career"} · ${p.n} GP</small></div>${tiles({ "Win rate": percent(p), "Goals / GP": per(p.g, p.n), "Ast / GP": per(p.a, p.n), "Saves / GP": per(p.s, p.n) })}<p>${next ? `${next - p.n} more games to reach ${next} appearances.` : `${p.n} games played.`} ${p.g + p.a} goal contributions.</p></section><section>${trend(
          h.samples.map((v) => v.ovr),
          "Overall rating",
          true,
        )}<p class="muted">Last ${h.samples.length} appearances · recalculated with peers at each game. Current: ${current?.ovr ?? "Unrated"}</p></section><section><div class="bar">${["Goals", "Assists", "Saves"].map((v, i) => action(v, "trend " + "gas"[i], this.metric === "gas"[i])).join("")}</div>${trend(
          h.samples.map((v) => v[this.metric]),
          "Per game",
        )}<details><summary>View game values</summary>${h.samples.map((v) => `<button class="list" data-cmd="game ${games.indexOf(scope[v.index])}">${stamp(scope[v.index])}<span class="tail">${v.g} G · ${v.a} A · ${v.s} S · ${v.ovr ?? "–"} OVR</span></button>`).join("")}</details></section><section><h2>Personal bests</h2>${tiles({ Goals: h.goals, Assists: h.assists, Saves: h.saves, "Win streak": h.best })}<p>Single-game highs · ${h.hats} hat tricks · ${h.shutouts} team clean sheets</p></section>`
      );
    }
    if (!others.length) return hub + "<p>Add a second player to compare.</p>";
    if (this.tab === "Groups") {
      const selected = [id, ...this.extra.filter((v) => v !== id)],
        g = group(scope, selected),
        p = g.members[0];
      return (
        hub +
        `<section><h2>Lineup with ${names[id]}</h2><p>Choose one or more teammates. Other players may also be on their side.</p><div class="bar">${others.map((i) => action(names[i], "group " + i, selected.includes(i))).join("")}</div>${selected.length < 2 ? "" : tiles({ Together: p.n, Wins: p.w, Draws: p.d, Losses: p.l }) + `<p>Selected players only: ${g.g} goals · ${g.a} assists · ${g.s} saves · ${g.m} MOTM</p>`}</section>` +
        (selected.length > 1 ? sheets(g.matches) : "")
      );
    }
    const matches =
      this.mode === "Overall"
        ? scope
        : shared(scope, [id, b], this.mode === "Rivals");
    const left = stats(matches, id),
      right = stats(matches, b);
    const rows: [string, (p: P) => string | number][] = [
      ["Games", (p) => p.n],
      ["W–D–L", (p) => `${p.w}–${p.d}–${p.l}`],
      ["Win rate", percent],
      ["Goals", (p) => p.g],
      ["Assists", (p) => p.a],
      ["Saves", (p) => p.s],
      ["G+A / GP", (p) => per(p.g + p.a, p.n)],
      ["MOTM", (p) => p.m],
    ];
    return (
      hub +
      `<section><div class="split"><h2>${names[id]} & ${names[b]}</h2>${select("peer", b, others)}</div><div class="bar">${["Together", "Rivals", "Overall"].map((t) => action(t, "pair " + t, t === this.mode)).join("")}</div><p>${this.mode === "Overall" ? "Each player’s full period." : this.mode === "Together" ? "Same side only." : "Opposite sides only."}</p><div class="duel"><strong>${names[id]}</strong><small>Metric</small><strong>${names[b]}</strong></div>${rows.map(([label, f]) => `<div class="duel"><b>${f(left)}</b>${label}<b>${f(right)}</b></div>`).join("")}</section><section><h2>Teammate chemistry</h2><p>Games alongside ${names[id]} · W–D–L · win rate</p>${
        others
          .map((i) => stats(scope, i, id))
          .filter((t) => t.n)
          .sort((a, b) => b.n - a.n)
          .map(
            (t) =>
              `<button class="list" data-cmd="partner ${t.id}">${names[t.id]}<span class="tail">${t.n} GP · ${t.w}–${t.d}–${t.l} · ${percent(t)}</span></button>`,
          )
          .join("") || "No shared games."
      }</section>` +
      sheets(
        matches.filter((g) => g.lines.some((l) => l.id === id || l.id === b)),
      )
    );
  }
}

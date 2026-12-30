import { group, history, shared, stamp } from "./analytics.ts";
import { stats, type Game } from "./engine.ts";
import { rate, record } from "./season.ts";
import { trends, radar, action, type Metric } from "./plots.ts";
import { chemistry, book, matchday, league } from "./boards.ts";
const tiles = (values: Record<string, number | string>) =>
  `<div class="totals">${Object.entries(values)
    .map(([k, v]) => `<div><strong>${v}</strong><small>${k}</small></div>`)
    .join("")}</div>`;
const per = (n: number, d: number) => (d ? (n / d).toFixed(2) : "—");
export class Insights {
  tab = "Form";
  peer = 1;
  mode = "Together";
  extra: number[] = [];
  metric: Metric = "g";
  range = 20;
  overlay = -1;
  dna = "Average";
  axis = 0;
  date = "";
  change(cmd: string, arg: string) {
    if (cmd === "panel") this.tab = arg;
    if (cmd === "pair") this.mode = arg;
    if (cmd === "dna") this.dna = arg;
    if (cmd === "trend") this.metric = arg as Metric;
    if (cmd === "group") {
      const i = +arg;
      this.extra = this.extra.includes(i)
        ? this.extra.filter((v) => v !== i)
        : [...this.extra, i];
    }
  }
  display(
    names: string[],
    id: number,
    games: Game[],
    scope: Game[],
    season: string,
    list: (g: Game) => string,
    photos: Map<number, string>,
  ) {
    const ids = names.map((_, i) => i),
      others = ids.filter((i) => i !== id);
    if (!others.includes(this.peer)) this.peer = others[0] ?? -1;
    if (this.overlay === id) this.overlay = -1;
    const b = this.peer;
    const select = (key: string, value: number, options: number[]) =>
      `<select aria-label="${key === "who" ? "Player" : "Compare player"}" id="${key}">${options.map((i) => `<option value="${i}" ${i === value ? "selected" : ""}>${names[i]}</option>`).join("")}</select>`;
    const hub = `<div class="split"><h1>Stats</h1>${select("who", id, ids)}</div><div class="panels">${["Form", "Compare", "Chemistry", "Groups", "League map", "Records", "Matchday", "Archive"].map((t) => action(t, "panel " + t.split(" ")[0], this.tab === t.split(" ")[0])).join("")}</div>`;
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
    if (!scope.length) return hub + "<p>No games in this period.</p>";
    if (this.tab === "League")
      return hub + league(scope, names, id, this.axis, photos);
    if (this.tab === "Matchday") return hub + matchday(scope, names, this.date);
    if (this.tab === "Records") return hub + book(scope, games, names);
    if (this.tab === "Chemistry") return hub + chemistry(scope, names, id);
    if (this.tab === "Form") {
      const p = stats(scope, id),
        h = history(scope, id, ids, Infinity);
      if (!p.n) return hub + "<p>No appearances in this period.</p>";
      const next = [5, 10, 25, 50, 100, 250, 500].find((t) => t > p.n);
      return (
        hub +
        `<section><div class="split"><h2>${names[id]}</h2><small>${season || "Career"} · ${p.n} GP</small></div>${tiles({ "Win rate": rate(p), "Goals / GP": per(p.g, p.n), "Ast / GP": per(p.a, p.n), "Saves / GP": per(p.s, p.n) })}<p>${next ? `${next - p.n} more games to reach ${next} appearances.` : `${p.n} games played.`} ${p.g + p.a} goal contributions.</p></section>` +
        trends(
          scope,
          games,
          names,
          id,
          this.metric,
          this.range,
          this.overlay,
          h,
        ) +
        `<details><summary>View game values</summary>${h.samples.map((v) => `<button class="list" data-cmd="game ${games.indexOf(scope[v.index])}">${stamp(scope[v.index])}<span class="tail">${v.g} G · ${v.a} A · ${v.s} S · ${v.ovr ?? "–"} OVR</span></button>`).join("")}</details><section><h2>Personal bests</h2>${tiles({ Goals: h.goals, Assists: h.assists, Saves: h.saves, "Win streak": h.best })}<p>Single-game highs · ${h.hats} hat tricks · ${h.shutouts} team clean sheets</p></section>`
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
    const info = (i: number) => {
      const p = stats(matches, i);
      return {
        Games: p.n,
        "W–D–L": record(p),
        "Win rate": rate(p),
        Goals: p.g,
        Assists: p.a,
        Saves: p.s,
        "G+A / GP": per(p.g + p.a, p.n),
        MOTM: p.m,
      };
    };
    const left = info(id),
      right = Object.values(info(b));
    return (
      hub +
      `<section><div class="split"><h2>${names[id]} & ${names[b]}</h2>${select("peer", b, others)}</div><div class="bar">${["Together", "Rivals", "Overall"].map((t) => action(t, "pair " + t, t === this.mode)).join("")}</div><p>${this.mode === "Overall" ? "Each player’s full period." : this.mode === "Together" ? "Same side only." : "Opposite sides only."}</p><div class="duel"><strong>${names[id]}</strong><small>Metric</small><strong>${names[b]}</strong></div>${Object.entries(
        left,
      )
        .map(
          ([label, v], i) =>
            `<div class="duel"><b>${v}</b>${label}<b>${right[i]}</b></div>`,
        )
        .join("")}</section>` +
      radar(scope, names, id, b, this.dna) +
      sheets(
        matches.filter((g) => g.lines.some((l) => l.id === id || l.id === b)),
      )
    );
  }
}

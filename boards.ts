import { result, stats, type Game } from "./engine.ts";
import { shared, stamp } from "./analytics.ts";
import {
  combinations,
  format,
  pool,
  rate,
  ratings,
  recap,
  record,
  total,
  uneven,
  type Player,
} from "./season.ts";
import { scatter } from "./plots.ts";
const row = (title: string, value: string, cmd: string) =>
  `<button class="list" data-cmd="${cmd}">${title}<b class="tail">${value}</b> ›</button>`;
export function chemistry(games: Game[], names: string[], id: number) {
  const ids = names.map((_, i) => i),
    lines = ids
      .filter((i) => i !== id)
      .map((i) => {
        const withGames = shared(games, [id, i]);
        return {
          i,
          with: stats(withGames, id),
          vs: stats(shared(games, [id, i], true), id),
          without: stats(
            games.filter((g) => !withGames.includes(g)),
            id,
          ),
        };
      })
      .filter((t) => t.with.n + t.vs.n);
  const best = lines
      .filter((t) => t.with.n >= 5)
      .sort((a, b) => b.with.w / b.with.n - a.with.w / a.with.n)[0],
    rival = lines
      .filter((t) => t.vs.n >= 5)
      .sort((a, b) => b.vs.l / b.vs.n - a.vs.l / a.vs.n)[0],
    most = lines.slice().sort((a, b) => b.with.n - a.with.n)[0];
  const cell = (p: Player) =>
    `<span style="--fill:${p.n ? rate(p) : "0%"}">${rate(p)}<small>${p.n} GP</small></span>`;
  const grid = ids.filter((i) =>
    games.some((g) => g.lines.some((l) => l.id === i)),
  );
  return `<section><h2>With vs. against</h2><p>Win rate for ${names[id]}. Without includes rivals and absences. Tap a row for the match list.</p>${best ? `<p>Best teammate · <b>${names[best.i]}</b> ${record(best.with)}</p>` : ""}${rival ? `<p>Toughest rival · <b>${names[rival.i]}</b> ${record(rival.vs)}</p>` : ""}${most?.with.n ? `<p>Most shared games · ${names[most.i]} (${most.with.n})</p>` : ""}<p class="muted">Best and toughest require 5 games. W–D–L.</p><div class="chem"><small>Player</small><small>With</small><small>Against</small><small>Without</small></div>${lines
    .sort((a, b) => b.with.n - a.with.n)
    .map(
      (t) =>
        `<button class="chem" data-cmd="partner ${t.i}"><b>${names[t.i]}</b>${cell(t.with)}${cell(t.vs)}${cell(t.without)}</button>`,
    )
    .join(
      "",
    )}</section><section><h2>Partnership matrix</h2><p>Win % together · stronger color means higher win rate. Tap to compare. A dot means fewer than 5 games.</p><div class="matrix" style="grid-template-columns:80px repeat(${grid.length},44px)"><b>Pair</b>${grid.map((i) => `<small>${names[i].slice(0, 3)}</small>`).join("")}${grid
    .map(
      (i) =>
        `<b>${names[i]}</b>${grid
          .map((j) => {
            if (i === j) return "<span>—</span>";
            const p = stats(shared(games, [i, j]), i);
            return `<button data-cmd="matrix ${i} ${j}" aria-label="${names[i]} and ${names[j]}, ${rate(p)} in ${p.n} games" style="--heat:${p.n >= 5 ? Math.round((p.w / p.n) * 46) : 0}%">${p.n < 5 ? "·" : rate(p)}</button>`;
          })
          .join("")}`,
    )
    .join("")}</div></section>`;
}
export function league(
  games: Game[],
  names: string[],
  id: number,
  axis: number,
  photos: Map<number, string>,
) {
  const ids = names.map((_, i) => i),
    { short, w, d, l } = uneven(games);
  const formats = [...new Set(games.map((g) => format(g).label))].sort();
  return (
    scatter(pool(games, ids), names, axis, photos) +
    `<section><h2>Does team size matter?</h2><p>${short.length} uneven games · smaller side ${w}W ${d}D ${l}L</p><p class="muted">Format · games · combined goals per game · ${names[id]} W–D–L</p>${formats
      .map((label) => {
        const gs = games.filter((g) => format(g).label === label),
          p = stats(gs, id);
        return `<div class="split statline"><strong>${label}</strong><span>${gs.length} GP</span><span>${(gs.reduce((s, g) => s + total(g), 0) / gs.length).toFixed(2)} G</span><b>${p.n ? record(p) : "—"}</b></div>`;
      })
      .join(
        "",
      )}</section><section><h2>Outnumbered</h2><p>Smaller side only · sorted by wins · W–D–L</p>${
      ids
        .map((i) =>
          stats(
            short.filter((g) =>
              g.lines.some((l) => l.id === i && l.side === format(g).short),
            ),
            i,
          ),
        )
        .filter((p) => p.n)
        .sort((a, b) => b.w - a.w)
        .map((p) =>
          row(names[p.id], `${record(p)} · ${rate(p)}`, "card " + p.id),
        )
        .join("") || "No uneven games."
    }</section>`
  );
}
export function book(scope: Game[], games: Game[], names: string[]) {
  const ids = names.map((_, i) => i),
    index = (g: Game) => games.indexOf(g),
    records = new Map<
      string,
      { score: number; entries: { title: string; gs: Game[] }[] }
    >();
  function log(label: string, score: number, title: string, gs: Game[]) {
    if (!score) return;
    const old = records.get(label);
    if (!old || score > old.score)
      records.set(label, { score, entries: [{ title, gs }] });
    else if (score === old.score) old.entries.push({ title, gs });
  }
  const streaks = ids.map(() => [[] as Game[], [] as Game[], [] as Game[]]);
  const ordered = scope.slice().reverse();
  ordered.forEach((g, i) => {
    const r = result(g),
      title = stamp(g),
      rs = ratings(ordered.slice(0, i + 1), ids);
    log("Highest combined score", total(g), title, [g]);
    log("Biggest winning margin", Math.abs(r.score[0] - r.score[1]), title, [
      g,
    ]);
    for (const p of r.players) {
      const who = names[p.id];
      for (const [label, v] of [
        ["Goals", p.g],
        ["Assists", p.a],
        ["Saves", p.s],
        ["Match impact", p.impact],
        ["Peak OVR", rs[p.id]?.ovr],
      ] as const)
        log(label, v ?? 0, who, [g]);
      [p.outcome === "W", p.g > 0, p.motm].forEach((ok, k) => {
        const streak = streaks[p.id][k];
        if (!ok) {
          streak.length = 0;
          return;
        }
        streak.push(g);
        log(
          ["Winning streak", "Scoring streak", "MOTM streak"][k],
          streak.length,
          who,
          streak.slice(),
        );
      });
    }
  });
  for (const i of ids) {
    const hats = scope.filter((g) =>
      g.lines.some((l) => l.id === i && l.g >= 3),
    );
    log("Hat tricks", hats.length, names[i], hats);
  }
  const pairs = combinations(scope, 2, 1);
  for (const pair of pairs) {
    let run: Game[] = [];
    for (const g of pair.matches) {
      if (result(g).players.find((l) => l.id === pair.ids[0])!.outcome === "L")
        run = [];
      else {
        run.push(g);
        log(
          "Unbeaten partnership",
          run.length,
          pair.ids.map((i) => names[i]).join(" + "),
          run.slice(),
        );
      }
    }
  }
  function teams(label: string, size: 2 | 3 | "team", gs = scope) {
    const groups = combinations(
      gs,
      size,
      size === "team" ? 2 : 5,
      gs !== scope,
    );
    const top = groups[0];
    return `<details><summary>${label} · ${top ? rate(top.p) : "Not enough games"}</summary>${groups
      .slice(0, 5)
      .map(
        (t) =>
          `<details><summary>${t.ids.map((i) => names[i]).join(" + ")} · ${record(t.p)}</summary>${t.matches.map((g) => row(stamp(g), result(g).score.join(" : "), "game " + index(g))).join("")}</details>`,
      )
      .join("")}</details>`;
  }
  return `<section class="book"><h2>Record book</h2><p>Tap a record to see all ties and games.</p>${[...records].map(([label, r]) => `<details><summary>${label} · ${r.score}<span>${r.entries[0].title}${r.entries.length > 1 ? ` +${r.entries.length - 1}` : ""}</span></summary>${r.entries.map((e) => `<p>${e.title}</p>` + e.gs.map((g) => row(stamp(g), result(g).score.join(" : "), "game " + index(g))).join("")).join("")}</details>`).join("")}</section><section class="book"><h2>Top lineups</h2><p>Win rate · 5+ games for pairs and trios, 2+ for identical teams. W–D–L.</p>${teams("Pair", 2)}${teams("Trio", 3)}${teams("Exact lineup", "team")}${teams("Outnumbered lineup", "team", uneven(scope).short)}</section>`;
}
export function matchday(scope: Game[], names: string[], date: string) {
  const dates = [
    ...new Set(scope.map((g) => g.date).filter((d) => d.length === 10)),
  ]
    .sort()
    .reverse();
  if (!dates.length) return "<p>No dated games in this period.</p>";
  if (!dates.includes(date)) date = dates[0];
  const { day, goals, rows } = recap(scope, names, date);
  return `<section><div class="split"><h2>Matchday</h2><select aria-label="Matchday date" id="matchday">${dates.map((d) => `<option ${d === date ? "selected" : ""}>${d}</option>`).join("")}</select></div><div class="poster"><small>${date} · ${day.length} games · ${goals} goals</small>${rows.map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`).join("")}</div><p>MVP: total match impact. Winning pairs: wins, then win rate. OVR gain needs ratings before and after.</p><button class="primary" data-cmd="recap">Save recap PNG</button><p class="muted">Includes player names. Share only with permission.</p></section>`;
}
export function downloadDay(name: string) {
  const el = document.querySelector<HTMLElement>(".poster")!,
    canvas = document.createElement("canvas"),
    c = canvas.getContext("2d")!;
  const lines = [...el.querySelectorAll("div")].map((d) => [
    d.firstElementChild!.textContent!,
    d.lastElementChild!.textContent!,
  ]);
  const font = "bold 44px system-ui";
  c.font = font;
  const groups = lines.map(([k, v]) => {
    const words = [""];
    for (const word of v.split(" ")) {
      if (c.measureText(words.at(-1) + " " + word).width > 918)
        words.push(word);
      else words[words.length - 1] += " " + word;
    }
    return { k, words };
  });
  canvas.width = 1080;
  canvas.height =
    330 + groups.reduce((n, g) => n + 82 + g.words.length * 60, 0);
  c.fillStyle = "#101011";
  c.fillRect(0, 0, 1080, canvas.height);
  function text(s: string, y: number, f: string, color = "#fff") {
    c.font = f;
    c.fillStyle = color;
    c.fillText(s, 72, y, 930);
  }
  text(name.toUpperCase(), 105, "bold 64px system-ui");
  text(
    "MATCHDAY   /   " + el.querySelector("small")!.textContent,
    172,
    "30px system-ui",
    "#a8bfff",
  );
  let y = 218;
  for (const { k, words } of groups) {
    c.fillStyle = "#444";
    c.fillRect(72, y, 930, 2);
    text(k.toUpperCase(), y + 48, "26px system-ui", "#aaa");
    y += 42;
    for (const w of words) text(w.trim(), (y += 60), font);
    y += 40;
  }
  const a = document.createElement("a");
  a.href = canvas.toDataURL();
  a.download = `Matchday-${document.querySelector<HTMLSelectElement>("#matchday")!.value}.png`;
  a.click();
}

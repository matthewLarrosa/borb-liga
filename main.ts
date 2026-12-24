import { card, result, shuffle, stats, type Game } from "./engine.ts";
const root = document.querySelector("main")!,
  names = [
    "Nico",
    "Sol",
    "Rafa",
    "Iris",
    "Kit",
    "Jules",
    "Leo",
    "Mika",
    "Paz",
    "Remy",
  ],
  ids = names.map((_, i) => i);
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10);
const games: Game[] = Array.from({ length: 15 }, (_, i) => ({
  date: `${i < 12 ? "2026" : "2025"}-01-${15 - i}`,
  other: [0, 0],
  lines: Array.from({ length: 8 }, (_, j) => ({
    id: (i * 3 + j * 7) % 10,
    side: +(j >= 4),
    g: ((i * j + 3 * j + i) % 7) % 3,
    a: (j + i) % 4 === 0 ? 1 : 0,
    s: (j * 3 + i) % 5 === 0 ? 2 : 0,
  })),
}));
let season = "2026",
  view = "Home",
  metric: "g" | "a" | "s" | "m" = "g",
  selected = ids.slice(0, 8),
  focus = 0,
  match = 0,
  edit = -1,
  draft: Game | undefined,
  swap = -1,
  subtract = false,
  undo: Game[] = [],
  size = 4;
const portraits = new Map<number, string>(),
  filters = ["Home", "Games", "Shuffle", "Cards"];
const scope = () => games.filter((g) => g.date.startsWith(season)),
  btn = (text: string, cmd: string, cls = "") =>
    `<button class="${cls}" data-cmd="${cmd}">${text}</button>`,
  face = (id: number) =>
    portraits.has(id)
      ? `<img class="ava" alt="" src="${portraits.get(id)}">`
      : `<b class="ava" style="background:hsl(${id * 43 + 40} 55% 84%)">${names[id][0]}</b>`;
function list(g: Game) {
  const r = result(g);
  return btn(
    `<b>${g.date}</b><span class="tail muted">${[0, 1].map((i) => g.lines.filter((x) => x.side === i).length).join("v")}</span><strong class="metric">${r.score.join(" : ")}</strong> ›`,
    `game ${games.indexOf(g)}`,
    "list",
  );
}
function render(animate = false) {
  const history = scope(),
    all = ids.map((id) => stats(history, id)),
    p = all[focus],
    active = !!draft;
  let body = "";
  if (view === "Home") {
    const sorted = all
      .slice()
      .sort(
        (a, b) =>
          b[metric] - a[metric] || names[a.id].localeCompare(names[b.id]),
      );
    body = `<div class="hero"><small>Pickup league &nbsp; / &nbsp; ${history.length} games</small><h1>Sunday Social</h1><div class="bar">${btn("＋ Log game", "start")}${btn("⇄ Shuffle teams", "Shuffle", "ghost")}</div></div><section><div class="split"><h2>Leaderboard</h2><small>${season || "Career"}</small></div><div class="bar">${["Goals", "Assists", "Saves", "MOTM"].map((v, i) => btn(v, "metric " + "gasm"[i], metric === "gasm"[i] ? "on" : "")).join("")}</div>${sorted.map((x) => btn(`<span>${x.n ? sorted.findIndex((y) => y[metric] === x[metric]) + 1 : "–"}</span>${face(x.id)}${names[x.id]}<span class="tail muted">${x.n} GP</span><b class="metric">${x[metric]}</b>`, `card ${x.id}`, "list")).join("")}</section><section><h2>Latest games</h2>${history.slice(0, 3).map(list).join("")}</section>`;
  } else if (view === "Games")
    body = `<div class="split"><h1>Games</h1>${btn("＋ Log game", "start", "primary")}</div><section>${history.map(list).join("") || "No games yet"}</section>`;
  else if (view === "Cards")
    body = `<div class="split"><h1>Player cards</h1><select id="who" aria-label="Player">${names.map((n, i) => `<option value="${i}" ${i === focus ? "selected" : ""}>${n}</option>`).join("")}</select></div><br><div class="cols profile"><div><canvas width="840" height="1120" aria-label="${names[focus]} player card"></canvas><div class="bar"><label class="upload">Add photo<input type="file" accept="image/*" id="photo"></label>${btn("Save PNG", "export", "primary")}${portraits.has(focus) ? btn("Remove", "remove") : ""}</div><p class="muted">Photos stay in this tab. Reload clears all changes.</p></div><div><section><h2>${names[focus]} · ${p.n} games</h2><p>${p.w} wins · ${p.d} draws · ${p.l} losses</p><p>${p.g} goals · ${p.a} assists · ${p.s} saves</p><p>${p.m} MOTM · Form: ${p.form.slice(0, 5).join(" ")}</p></section><section><h2>Teammate chemistry</h2><p class="muted">Games together · W–D–L</p>${ids
      .filter((i) => i !== focus)
      .map((i) => stats(history, i, focus))
      .filter((t) => t.n)
      .sort((x, y) => y.n - x.n)
      .map((t) =>
        btn(
          `${face(t.id)}${names[t.id]}<span class="tail muted">${t.n} GP</span> ${t.w}–${t.d}–${t.l}`,
          `card ${t.id}`,
          "list",
        ),
      )
      .join("")}</section></div></div>`;
  else if (view === "Shuffle")
    body = `<h1>Who’s playing?</h1><div class="bar">${btn("Everyone", "all")}${btn("Clear", "clear")}<b class="tail">${selected.length} selected</b></div><div class="cols">${ids.map((i) => btn(face(i) + names[i] + (selected.includes(i) ? " ✓" : ""), "pick " + i, "chip " + (selected.includes(i) ? "on" : ""))).join("")}</div><section>${
      selected.length < 2
        ? "Select at least two players"
        : `<div class="split"><b>Team sizes</b><select aria-label="Team sizes" id="size">${selected
            .slice(1)
            .map(
              (_, i) =>
                `<option ${i + 1 === size ? "selected" : ""} value="${i + 1}">${i + 1} vs ${selected.length - i - 1}</option>`,
            )
            .join(
              "",
            )}</select></div><div class="bar">${btn("⇄ Deal teams", "deal", "primary")}${btn("In pick order", "manual")}</div>`
    }</section>`;
  else {
    const g = draft || games[match],
      r = result(g),
      winner = r.players.filter((x) => x.motm),
      isDeal = view === "Deal";
    body = `<div class="split"><h2>${isDeal ? "Your lineup" : active ? "Record game" : "Game report"}</h2>${active ? btn("Discard", "discard") : g.date}</div>`;
    if (isDeal)
      body += `<section><p>Tap two players to swap sides.</p><br><div class="cols">${[
        0, 1,
      ]
        .map(
          (side) =>
            `<div><small>Team ${"AB"[side]}</small>${g.lines
              .filter((x) => x.side === side)
              .map(
                (x, i) =>
                  `<div style="margin:10px 0;animation-delay:${(i * 2 + side) * 85}ms" class="${animate ? "deal" : ""}">${btn(face(x.id) + names[x.id], `swap ${x.id}`, "chip " + (swap === x.id ? "on" : ""))}</div>`,
              )
              .join("")}</div>`,
        )
        .join(
          "",
        )}</div><div class="bar">${btn("Use teams", "use", "primary")}${btn("Shuffle again", "deal")}${btn("Change players", "change")}</div></section>`;
    else
      body += `<div class="split field"><b>Team A</b><span class="score">${r.score.join(" : ")}</span>${active ? btn(subtract ? "− Subtract" : "+ Add", "toggle", "ghost") : ""}<b>Team B</b></div>${[
        0, 1,
      ]
        .map(
          (side) =>
            `<section><div class="entry"><b>Team ${"AB"[side]}</b><small>G</small><small>A</small><small>S</small></div>${g.lines
              .filter((x) => x.side === side)
              .map(
                (x) =>
                  `<div class="entry"><strong>${names[x.id]}</strong>${(["g", "a", "s"] as const).map((k) => (active ? `<button aria-label="${names[x.id]} ${k}" data-cmd="inc ${x.id} ${k}">${x[k]}</button>` : `<center>${x[k]}</center>`)).join("")}</div>`,
              )
              .join(
                "",
              )}${active ? btn("Other goals: " + g.other[side], "other " + side) : g.other[side] ? "Other goals: " + g.other[side] : ""}</section>`,
        )
        .join(
          "",
        )}${active ? `<div class="bar"><input aria-label="Played on" id="date" type="date" max="${today}" value="${g.date}">${btn("Undo", "undo")}${btn("Save game", "save", "primary")}</div><p>Tap to add. Undo reverses the latest change.</p>` : `<div class="hero"><small>Man of the match</small><h1>${winner.map((x) => names[x.id]).join(" & ") || "No award"}</h1>${winner.length ? winner[0].impact + " impact points" : ""}</div><div class="bar">${btn("Same teams", "again", "primary")}${btn("Shuffle again", "remix")}${btn("Edit stats", "edit")}</div>`}`;
  }
  const years = [...new Set(games.map((g) => g.date.slice(0, 4)))]
    .sort()
    .reverse();
  root.innerHTML = `<header><div class="row"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#103e31"/><path d="M5 25Q19 27 22 16Q28 8 35 17L42 20L35 22Q31 43 5 25" fill="#dcff87"/><circle cx="30" cy="17" r="2"/></svg><strong>Borb Liga</strong></div><small>Demo league</small>${active ? "" : `<select id="season" aria-label="Season">${[...years, ""].map((y) => `<option value="${y}" ${season === y ? "selected" : ""}>${y || "All time"}</option>`).join("")}</select>`}</header><nav>${filters.map((t) => btn(t, t, t === view ? "on" : "")).join("")}</nav>${body}<footer>Fictional demo · Changes last until reload ${btn("Reset", "reset", "plain")}</footer>`;
  if (view === "Cards") draw(p, card(p, all));
}
function draw(p: ReturnType<typeof stats>, rating: ReturnType<typeof card>) {
  const canvas = document.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!,
    photo = portraits.get(p.id),
    img = new Image();
  function paint() {
    ctx.scale(2, 2);
    const ink = "#173b30",
      paper = "#fff5cf";
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, 420, 560);
    const gold = ctx.createLinearGradient(0, 0, 370, 540);
    ["#a4681c", "#fff1b2", "#eac065", "#f6db8d", "#a0631b"].forEach((c, i) =>
      gold.addColorStop(i / 4, c),
    );
    ctx.fillStyle = gold;
    ctx.strokeStyle = paper;
    const shape = new Path2D(
      "M20 82 Q210 -42 400 82 L400 422 Q400 490 210 542 Q20 490 20 422 Z",
    );
    ctx.fill(shape);
    ctx.stroke(shape);
    ctx.textAlign = "center";
    function label(
      text: string,
      y: number,
      size: number,
      x = 210,
      color = ink,
    ) {
      ctx.font = `bold ${size}px Arial`;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }
    label("★   BORB LIGA   ★", 58, 16);
    label(String(rating?.ovr ?? "–"), 146, 56, 92);
    label("OVR", 167, 13, 92);
    label(rating?.tier.toUpperCase() || "UNRATED", 192, 13, 92);
    ctx.save();
    ctx.beginPath();
    ctx.arc(249, 166, 95, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = ink;
    ctx.fillRect(150, 65, 200, 200);
    if (photo) {
      const s = Math.min(img.width, img.height);
      ctx.drawImage(
        img,
        (img.width - s) / 2,
        (img.height - s) / 2,
        s,
        s,
        154,
        71,
        190,
        190,
      );
    } else label(names[p.id][0], 200, 104, 249, paper);
    ctx.restore();
    ctx.fillStyle = paper;
    ctx.fillRect(49, 246, 322, 67);
    label(names[p.id].toUpperCase(), 280, 32);
    label(`${p.n} GP  •  ${rating?.role.toUpperCase() || "UNRATED"}`, 302, 13);
    ctx.fillStyle = ink;
    ctx.fillRect(49, 320, 322, 113);
    Object.entries(
      rating?.attrs ?? {
        SCO: "–",
        DEF: "–",
        WIN: "–",
        IMP: "–",
        CRE: "–",
        CONS: "–",
      },
    ).forEach(([k, v], i) =>
      label(
        `${v}  ${k}`,
        349 + Math.floor(i / 2) * 34,
        20,
        i % 2 ? 285 : 135,
        paper,
      ),
    );
    label(
      `${season || "CAREER"}   •   ${p.w}W ${p.d}D ${p.l}L   •   ${p.m} MOTM`,
      459,
      14,
    );
    label(`${p.g} G    ${p.a} A    ${p.s} S`, 484, 16);
    label("SUNDAY SOCIAL", 508, 11);
  }
  if (photo) {
    img.onload = paint;
    img.src = photo;
  } else paint();
}
function begin() {
  view = "Shuffle";
  size = Math.ceil(selected.length / 2);
  edit = -1;
  draft = undefined;
  undo = [];
  swap = -1;
}
root.onclick = (e) => {
  const cmd = (e.target as HTMLElement).closest("button")?.dataset.cmd;
  if (!cmd) return;
  const [action, arg, k] = cmd.split(" "),
    i = +arg;
  let animate = false,
    scroll = true;
  if (filters.includes(action) || action === "start" || action === "discard") {
    if (draft && !confirm("Discard this game?")) return;
    begin();
    if (action === "discard") view = "Home";
    else if (action !== "start") view = action;
  } else if (action === "metric") {
    metric = arg as typeof metric;
    scroll = false;
  } else if (action === "card") {
    focus = i;
    view = "Cards";
  } else if (action === "game") {
    match = i;
    view = "Report";
  } else if (action === "reset") return location.reload();
  else if (action === "remove") portraits.delete(focus);
  else if (action === "export") {
    const a = document.createElement("a");
    a.download = names[focus] + ".png";
    a.href = document.querySelector("canvas")!.toDataURL();
    a.click();
    return;
  } else if (["all", "clear", "pick"].includes(action)) {
    selected =
      action === "all"
        ? ids.slice()
        : action === "clear"
          ? []
          : selected.includes(i)
            ? selected.filter((v) => v !== i)
            : [...selected, i];
    size = Math.ceil(selected.length / 2);
    scroll = false;
  } else if (action === "deal" || action === "manual" || action === "remix") {
    if (action === "remix") {
      selected = games[match].lines.map((x) => x.id);
      begin();
    }
    let lines = shuffle(selected, size);
    if (action === "manual")
      lines = lines.map((l, j) => ({ ...l, id: selected[j] }));
    draft = { date: today, lines, other: [0, 0] };
    view = "Deal";
    swap = -1;
    animate = true;
  } else if (action === "change") begin();
  else if (action === "swap" && draft) {
    scroll = false;
    if (swap === -1) swap = i;
    else {
      const a = draft.lines.find((x) => x.id === swap)!,
        b = draft.lines.find((x) => x.id === i)!;
      [a.id, b.id] = [b.id, a.id];
      swap = -1;
    }
  } else if (action === "use") view = "Entry";
  else if (action === "again" || action === "edit") {
    draft = structuredClone(games[match]);
    edit = action === "edit" ? match : -1;
    if (edit < 0) {
      draft.date = today;
      draft.other = [0, 0];
      draft.lines.forEach((l) => (l.g = l.s = l.a = 0));
    }
    view = "Entry";
    undo = [];
  } else if (draft && (action === "inc" || action === "other")) {
    undo.push(structuredClone(draft));
    const update = (v: number) => Math.max(0, v + (subtract ? -1 : 1));
    if (action === "other") draft.other[i] = update(draft.other[i]);
    else {
      const row = draft.lines.find((x) => x.id === i)!,
        key = k as "g" | "s" | "a";
      row[key] = update(row[key]);
    }
    scroll = false;
  } else if (action === "toggle") {
    subtract = !subtract;
    scroll = false;
  } else if (action === "undo" && draft) {
    draft = undo.pop() || draft;
    scroll = false;
  } else if (action === "save" && draft) {
    if (!draft.date || draft.date > today) return alert("Check game date");
    result(draft);
    if (edit >= 0) games.splice(edit, 1);
    games.unshift(draft);
    games.sort((a, b) => b.date.localeCompare(a.date));
    match = games.indexOf(draft);
    season = draft.date.slice(0, 4);
    draft = undefined;
    view = "Report";
  }
  render(animate);
  if (scroll) window.scrollTo(0, 0);
};
root.onchange = (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "size") {
    size = +el.value;
    return;
  }
  if (el.id === "date" && draft) {
    draft.date = el.value;
    return;
  }
  if (el.id === "season") {
    season = el.value;
    if (view === "Report") view = "Games";
  }
  if (el.id === "who") focus = +el.value;
  if (el.id === "photo" && el.files?.length) {
    const file = el.files[0],
      id = focus,
      img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = () => {
      portraits.set(id, url);
      render();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      alert("Try JPEG or PNG");
    };
    img.src = url;
    return;
  }
  render();
};
render();

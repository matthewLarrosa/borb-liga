import { card, result, shuffle, stats, type Game } from "./engine.ts";
import { paintCard, chooseCrop, logo } from "./portrait.ts";
import { enhance, theme } from "./presentation.ts";
import { stamp } from "./analytics.ts";
import { Insights } from "./insights.ts";
import { around, balanced, ratings } from "./season.ts";
import { bindPlots } from "./plots.ts";
import { downloadDay } from "./boards.ts";
const insights = new Insights();
import { live, load, request, settings, escapeHTML } from "./league.ts";
import { clearDraft, persist, resume, install } from "./recovery.ts";
install();
const root = document.querySelector("main")!;
// Keep the tab bar outside the mobile scroll area, including when Safari's bars resize.
const mobile = matchMedia("(max-width: 700px)");
function layoutTabs() {
  const nav = root.querySelector("nav");
  if (!nav) return;
  const screen = root.querySelector<HTMLElement>(".screen");
  if (mobile.matches && !screen) {
    const content = document.createElement("div");
    content.className = "screen";
    nav.remove();
    content.append(...root.childNodes);
    root.append(content, nav);
  } else if (!mobile.matches && screen) {
    screen.replaceWith(...screen.childNodes);
    root.querySelector("header")!.after(nav);
  }
}
mobile.addEventListener("change", layoutTabs);
const pageScroll = () => root.querySelector<HTMLElement>(".screen") ?? window;
// WebKit can still begin native magnification despite touch-action.
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(
    type,
    (e) => {
      if (matchMedia("(pointer: coarse)").matches) e.preventDefault();
    },
    { passive: false },
  );
}
async function launch() {
  const state = live ? await load() : null;
  const admin = state?.me.role !== "member";
  const leagueName = state?.name ?? "Sunday Social";
  const canPhoto = () =>
    admin || state?.me.player === state?.players[focus]?.id;
  let pending = false,
    gameKey = "";
  const names = state
      ? state.players.map((p) => escapeHTML(p.name))
      : [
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
  const games: Game[] = state
    ? state.games.map(({ body }) => ({
        ...body,
        lines: body.lines.map((l) => ({
          ...l,
          id: state.players.findIndex((p) => p.id === l.id),
        })),
      }))
    : Array.from({ length: 15 }, (_, i) => ({
        date: `${i < 12 ? "2026" : "2025"}-01-${String(15 - i).padStart(2, "0")}`,
        other: [0, 0],
        lines: Array.from({ length: 8 }, (_, j) => ({
          id: (i * 3 + j * 7) % 10,
          side: +(j >= 4),
          g: ((i * j + 3 * j + i) % 7) % 3,
          a: (j + i) % 4 === 0 ? 1 : 0,
          s: (j * 3 + i) % 5 === 0 ? 2 : 0,
        })),
      }));
  const records = new Map(games.map((g, i) => [g, state?.games[i]]));
  let season = state ? today.slice(0, 4) : "2026",
    view = state && !ids.length ? "League" : "Home",
    metric: "g" | "a" | "s" | "m" = "g",
    selected = ids.slice(0, 8),
    focus = Math.max(
      0,
      state?.players.findIndex((p) => p.id === state.me.player) ?? 0,
    ),
    match = 0,
    edit = -1,
    draft: Game | undefined,
    swap = -1,
    subtract = false,
    undo: Game[] = [],
    size = 4;
  const recovered = state && resume(state);
  if (recovered) {
    ({ draft, edit, gameKey, view } = recovered);
    selected = draft.lines.map((l) => l.id);
    size = draft.lines.filter((l) => l.side === 0).length;
  }
  const saveDraft = () =>
    !state || persist(state, draft, view, gameKey, records.get(games[edit]));
  const portraits = new Map<number, string>(),
    filters = [
      "Home",
      "Games",
      ...(admin ? ["Shuffle"] : []),
      ...(ids.length ? ["Cards", "Stats"] : []),
      ...(state ? ["League"] : []),
    ];
  state?.players.forEach((p, i) => {
    if (p.photo) portraits.set(i, `/api/photos/${p.id}`);
  });
  const scope = () => games.filter((g) => g.date.startsWith(season)),
    btn = (text: string, cmd: string, cls = "") =>
      !admin && ["start", "again", "remix", "edit", "Shuffle"].includes(cmd)
        ? ""
        : `<button class="${cls}" data-cmd="${cmd}">${text}</button>`,
    face = (id: number) =>
      portraits.has(id)
        ? `<img class="ava" alt="" src="${portraits.get(id)}">`
        : `<b class="ava">${names[id][0]}</b>`;
  function list(g: Game) {
    const r = result(g);
    return btn(
      `<b>${stamp(g)}</b><span class="tail muted">${[0, 1].map((i) => g.lines.filter((x) => x.side === i).length).join("v")}</span><strong class="metric">${r.score.join(" : ")}</strong> ›`,
      `game ${games.indexOf(g)}`,
      "list",
    );
  }
  function render(animate = false) {
    const scrollTop = root.querySelector(".screen")?.scrollTop ?? 0;
    const history = scope(),
      all = ids.map((id) => stats(history, id)),
      p = all[focus],
      active = !!draft;
    let body = "";
    if (view === "Stats")
      body = insights.display(
        names,
        focus,
        games,
        history,
        season,
        list,
        portraits,
      );
    else if (view === "League" && state) body = settings(state);
    else if (view === "Home") {
      const sorted = all
        .slice()
        .sort(
          (a, b) =>
            b[metric] - a[metric] || names[a.id].localeCompare(names[b.id]),
        );
      body = `<div class="hero"><small>Pickup league &nbsp; / &nbsp; ${history.length} games</small><h1>${escapeHTML(leagueName)}</h1><div class="bar">${btn("＋ Log game", "start")}${btn("⇄ Shuffle teams", "Shuffle", "ghost")}</div></div><div class="dashboard"><section><div class="split"><h2>Leaderboard</h2><small>${season || "Career"}</small></div><div class="bar">${["Goals", "Assists", "Saves", "MOTM"].map((v, i) => btn(v, "metric " + "gasm"[i], metric === "gasm"[i] ? "on" : "")).join("")}</div>${sorted.map((x) => btn(`<span>${x.n ? sorted.findIndex((y) => y[metric] === x[metric]) + 1 : "–"}</span>${face(x.id)}${names[x.id]}<span class="tail muted">${x.n} GP</span><b class="metric">${x[metric]}</b>`, `card ${x.id}`, "list")).join("")}</section><section><h2>Latest games</h2>${history.slice(0, 3).map(list).join("")}</section>`;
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
              )}</select></div><div class="bar">${btn("⇄ Deal teams", "deal", "primary")}${btn("In pick order", "manual")}${btn("Balance by OVR", "balance")}</div><p class="muted">Balance aims for similar average ratings. Unrated players use the league average. Without ratings, teams are random.</p>`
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
      if (g.sourceNumber && !active) {
        body = body
          .replace(btn("Edit stats", "edit"), "")
          .replace(`${g.date}</div>`, `${stamp(g)}</div>`)
          .replace(
            `${winner[0]?.impact} impact points`,
            "Historical award · Imported result",
          );
      }
    }
    const years = [
      ...new Set([
        ...(state ? [today.slice(0, 4)] : []),
        ...games.map((g) => g.date.slice(0, 4)),
      ]),
    ]
      .sort()
      .reverse();
    if (view === "Home") body += "</div>" + around(history, names);
    const footer = state
      ? `${state.me.role} · Private league ${btn("Sign out", "logout", "plain")}`
      : `Fictional demo · Changes last until reload ${btn("Reset", "reset", "plain")}`;
    root.innerHTML = `<header><div class="row"><img class="brand" src="${logo}" alt=""><strong>Borb Liga</strong></div><small>${state ? "Private" : "Demo"} league</small>${active ? "" : `<select id="season" aria-label="Season">${[...years, ""].map((y) => `<option value="${y}" ${season === y ? "selected" : ""}>${y || "All time"}</option>`).join("")}</select>`}</header><nav>${filters.map((t) => btn(t, t, t === view ? "on" : "")).join("")}</nav>${body}<footer>${footer}</footer>`;
    if (state && draft) {
      const ok = saveDraft();
      root
        .querySelector("nav")!
        .insertAdjacentHTML(
          "afterend",
          `<aside role="status">${ok ? "Draft on this device · Not submitted" : "Storage unavailable. Keep this page open until saved."}</aside>`,
        );
    }
    if (view === "League" && state?.me.role === "owner")
      root.insertAdjacentHTML(
        "beforeend",
        '<section><h2>League backup</h2><p>Roster, results and correction history. Excludes private photos and accounts.</p><a download href="/api/export">Download records (.json)</a></section>',
      );
    if (location.protocol !== "file:")
      root
        .querySelector("footer")!
        .insertAdjacentHTML(
          "beforeend",
          "<details><summary>Install on your phone</summary><p>iPhone: open this page in Safari, tap Share, then Add to Home Screen. Android: open Chrome’s menu and choose Install app or Add to Home screen. Install from /league for private games or /demo for practice.</p></details>",
        );
    if (view === "Cards" && state) {
      root.querySelector(".profile p")!.textContent =
        "Private to your league · JPEG, PNG or WebP, up to 4 MB.";
      if (!canPhoto())
        root
          .querySelectorAll('.upload,[data-cmd="remove"]')
          .forEach((n) => n.remove());
    }
    enhance(
      root,
      view,
      all,
      names,
      focus,
      view === "Report"
        ? result(games[match])
            .players.filter((x) => x.motm)
            .map((x) => x.id)
        : [],
    );
    layoutTabs();
    if (view === "Stats") bindPlots(root);
    if (mobile.matches) pageScroll().scrollTo(0, scrollTop);
    for (const canvas of root.querySelectorAll("canvas")) {
      const id = Number(canvas.dataset.id ?? focus);
      const download =
        root.querySelector<HTMLButtonElement>("[data-cmd=export]");
      if (download) download.disabled = true;
      const year = canvas.dataset.year;
      const pool = year
        ? ids.map((i) =>
            stats(
              games.filter((g) => g.date.startsWith(year)),
              i,
            ),
          )
        : all;
      paintCard(
        canvas,
        pool[id],
        card(pool[id], pool),
        names[id],
        year ?? season,
        leagueName,
        portraits.get(id),
        !!state && !state.players[id].framed,
      ).then(() => {
        if (download) download.disabled = false;
      });
    }
  }
  function begin() {
    view = "Shuffle";
    size = Math.ceil(selected.length / 2);
    edit = -1;
    draft = undefined;
    undo = [];
    swap = -1;
  }
  root.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fields = Object.fromEntries(new FormData(form));
    try {
      await request(form.id, {
        ...fields,
        player: Number(fields.player) || null,
      });
      location.reload();
    } catch (err) {
      alert(String(err));
    }
  };
  root.onclick = async (e) => {
    if (pending) return;
    const wasDraft = !!draft;
    const cmd = (e.target as HTMLElement).closest("button")?.dataset.cmd;
    if (!cmd) return;
    const [action, arg, k] = cmd.split(" "),
      i = +arg;
    if (action === "recap") {
      downloadDay(leagueName);
      return;
    }
    if (action === "leagueStats") {
      view = "Stats";
      insights.tab = "League";
      render();
      pageScroll().scrollTo(0, 0);
      return;
    }
    if (action === "matrix") {
      focus = i;
      insights.peer = +k;
      insights.tab = "Compare";
      insights.mode = "Together";
      render();
      pageScroll().scrollTo(0, 0);
      return;
    }
    if (["panel", "pair", "trend", "group", "dna"].includes(action)) {
      insights.change(action, arg);
      render();
      return;
    }
    if (action === "partner") {
      insights.tab = "Compare";
      insights.peer = i;
      insights.mode = "Together";
      render();
      pageScroll().scrollTo(0, 0);
      return;
    }
    if (action === "year") {
      season = arg;
      view = "Cards";
      render();
      pageScroll().scrollTo(0, 0);
      return;
    }
    if (action === "theme") {
      theme();
      return;
    }
    if (action === "member" && state) {
      const form = document.querySelector<HTMLFormElement>("#members")!;
      const m = state.members[i];
      for (const field of ["email", "role", "player"] as const) {
        (form.elements.namedItem(field) as HTMLInputElement).value = String(
          m[field] ?? "",
        );
      }
      form.scrollIntoView();
      return;
    }
    if (action === "logout") {
      try {
        if (draft && !confirm("Sign out and discard this draft?")) return;
        await request("logout", {});
        if (state) clearDraft(state);
        location.reload();
      } catch (err) {
        alert(String(err));
      }
      return;
    }
    if (action === "remove" && state) {
      try {
        await request("photos/" + state.players[focus].id, undefined, "DELETE");
      } catch (err) {
        alert(String(err));
        return;
      }
    }
    if (["use", "again", "edit"].includes(action)) {
      subtract = false;
      gameKey = crypto.randomUUID();
    }
    let animate = false,
      scroll = true;
    if (
      filters.includes(action) ||
      action === "start" ||
      action === "discard"
    ) {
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
    } else if (["balance", "deal", "manual", "remix"].includes(action)) {
      if (action === "remix") {
        selected = games[match].lines.map((x) => x.id);
        begin();
      }
      let lines =
        action === "balance"
          ? balanced(
              selected,
              size,
              ratings(scope(), ids).map((r) => r?.ovr ?? null),
            )
          : shuffle(selected, size);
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
        delete draft.sourceNumber;
        draft.lines.forEach((l) => delete l.historicalAward);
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
      if (state) {
        const old = records.get(games[edit]);
        const id = old?.id ?? gameKey;
        const body = {
          ...draft,
          lines: draft.lines.map((l) => ({ ...l, id: state.players[l.id].id })),
        };
        pending = true;
        root.inert = true;
        try {
          const { version } = await request(
            "games/" + id,
            { ...body, version: old?.version ?? 0 },
            "PUT",
          );
          records.set(draft, { id, version, body });
        } catch (err) {
          alert("Not saved. " + String(err));
          return;
        } finally {
          pending = false;
          root.inert = false;
        }
      }
      if (edit >= 0) games.splice(edit, 1, draft);
      else games.unshift(draft);
      games.sort((a, b) => b.date.localeCompare(a.date));
      match = games.indexOf(draft);
      season = draft.date.slice(0, 4);
      draft = undefined;
      view = "Report";
    }
    if (state && wasDraft && !draft) clearDraft(state);
    render(animate);
    if (scroll) pageScroll().scrollTo(0, 0);
  };
  root.onchange = (e) => {
    const el = e.target as HTMLInputElement;
    if (el.form) return;
    if (el.id === "size") {
      size = +el.value;
      return;
    }
    if (el.id === "date" && draft) {
      draft.date = el.value;
      if (draft.date) saveDraft();
      return;
    }
    if (el.id === "season") {
      season = el.value;
      if (view === "Report") view = "Games";
    }
    if (el.id === "axes") insights.axis = +el.value;
    if (el.id === "window") insights.range = +el.value;
    if (el.id === "overlay") insights.overlay = +el.value;
    if (el.id === "matchday") insights.date = el.value;
    if (el.closest(".plot")) return;
    if (el.id === "peer") insights.peer = +el.value;
    if (el.id === "who") {
      focus = +el.value;
      insights.extra = [];
    }
    if (el.id === "photo" && el.files?.length) {
      const file = el.files[0],
        id = focus,
        img = new Image(),
        url = URL.createObjectURL(file);
      img.onload = async () => {
        const pool = ids.map((i) => stats(scope(), i));
        const cropped = await chooseCrop(img, [
          pool[id],
          card(pool[id], pool),
          names[id],
          season,
          leagueName,
        ]);
        URL.revokeObjectURL(url);
        el.value = "";
        if (!cropped) return;
        if (state) {
          try {
            await request(
              `photos/${state.players[id].id}?framed=1`,
              cropped,
              "PUT",
            );
            state.players[id].framed = true;
            portraits.set(
              id,
              `/api/photos/${state.players[id].id}?v=${Date.now()}`,
            );
          } catch (err) {
            alert(String(err));
          }
        } else {
          const prev = portraits.get(id);
          if (prev) URL.revokeObjectURL(prev);
          portraits.set(id, URL.createObjectURL(cropped));
        }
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
}
launch().catch((err) => {
  root.innerHTML =
    '<h1>Borb Liga</h1><p></p><br><a href="/demo">Try the public demo</a>';
  const message = String(err);
  if (message.includes("Please sign in"))
    root.insertAdjacentHTML(
      "beforeend",
      '<div class="bar"><a href="/auth/google">Sign in with Google</a></div>',
    );
  else
    root.insertAdjacentHTML(
      "beforeend",
      '<div class="bar"><a href="/league">Retry connection</a></div>',
    );
  root.querySelector("p")!.textContent = navigator.onLine
    ? message
    : "Connect to verify access and recover saved drafts.";
});

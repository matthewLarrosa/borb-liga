import { type Game, result } from "./engine.ts";
import { live, type State } from "./league.ts";
const key = (s: State) => "borb-draft:" + s.draftScope;
export function clearDraft(s: State) {
  try {
    localStorage.removeItem(key(s));
  } catch {}
}
export function persist(
  s: State,
  draft: Game | undefined,
  view: string,
  gameKey: string,
  edit?: State["games"][number],
) {
  if (!draft) {
    clearDraft(s);
    return true;
  }
  try {
    localStorage.setItem(
      key(s),
      JSON.stringify({
        until: Date.now() + 86400000,
        stage: view === "Deal" ? "Deal" : "Entry",
        date: draft.date,
        other: draft.other,
        gameKey,
        edit: edit?.id,
        version: edit?.version,
        lines: draft.lines.map((l) => ({ ...l, id: s.players[l.id].id })),
      }),
    );
    return true;
  } catch {
    return false;
  }
}
export function resume(s: State) {
  try {
    const raw = localStorage.getItem(key(s));
    if (!raw) return;
    const d = JSON.parse(raw);
    if (s.me.role === "member" || !(d.until > Date.now())) throw Error();
    const edit = s.games.findIndex((g) => g.id === d.edit);
    if (d.edit && (edit < 0 || s.games[edit].version !== d.version))
      throw Error();
    if (!d.edit && s.games.some((g) => g.id === d.gameKey)) throw Error();
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
      !Array.isArray(d.other) ||
      d.other.length !== 2 ||
      !["Deal", "Entry"].includes(d.stage) ||
      !Array.isArray(d.lines) ||
      (d.stage === "Entry" && !/^[a-f0-9-]{36}$/.test(d.gameKey))
    )
      throw Error();
    const draft: Game = {
      date: d.date,
      other: d.other,
      lines: d.lines.map(
        ({ id, g, a, s: saves, side }: Game["lines"][number]) => ({
          id: s.players.findIndex((p) => p.id === id),
          g,
          a,
          s: saves,
          side,
        }),
      ),
    };
    if (draft.lines.some((l) => l.id < 0)) throw Error();
    result(draft);
    return {
      draft,
      edit,
      view: d.stage as string,
      gameKey: d.gameKey as string,
    };
  } catch {
    clearDraft(s);
    return;
  }
}
export function connection() {
  const el = document.querySelector<HTMLElement>("#network");
  if (el) {
    el.hidden = navigator.onLine;
    el.textContent = live
      ? "Offline. Reconnect before saving."
      : "Offline · Demo only.";
  }
}
export function install() {
  if (location.protocol === "file:") return;
  document
    .querySelector("main")!
    .insertAdjacentHTML(
      "beforebegin",
      '<aside id="network" role="status" hidden></aside>',
    );
  connection();
  window.addEventListener("offline", connection);
  window.addEventListener("online", connection);
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => console.warn("Offline demo unavailable"));
  window.addEventListener("pageshow", (event) => {
    if (live && event.persisted) location.reload();
  });
}

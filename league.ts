import type { Game } from "./engine.ts";
export const live = /^\/league\/?$/.test(location.pathname);
type Member = {
  email: string;
  player: number | null;
  role: "owner" | "admin" | "member";
};
export type State = {
  draftScope: string;
  name: string;
  me: Member;
  members: Member[];
  players: { name: string; id: number; photo: boolean; framed?: boolean }[];
  games: { body: Game; id: string; version: number }[];
};
export async function request(
  path: string,
  data?: unknown,
  method = data ? "POST" : "GET",
) {
  const binary = data instanceof Blob;
  const r = await fetch("/api/" + path, {
    method,
    headers: data && !binary ? { "Content-Type": "application/json" } : {},
    body: binary ? data : JSON.stringify(data),
  });
  if (!r.ok) throw Error(r.status === 401 ? "Please sign in." : await r.text());
  if (r.status !== 204) return r.json();
}
export const escapeHTML = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const load = async (): Promise<State> => request("state");
export function settings(s: State) {
  const owner = s.me.role === "owner";
  return `<h1>League</h1><p>${escapeHTML(s.me.email)} · ${s.me.role}</p><section><h2>Roster</h2><p>${s.players.map((p) => escapeHTML(p.name)).join(" · ") || "Add your first player"}</p>${s.me.role === "member" ? "" : `<form id="players" class="bar"><input name="name" placeholder="Player name" required maxlength="30"><button class="primary">Add player</button></form>`}</section>${owner ? `<section><h2>Account access</h2><p>Allow a verified Google email, then send your friend this page’s URL. Select an existing account to change its role or revoke access.</p>${s.members.map((m, i) => `<button class="list" data-cmd="member ${i}">${escapeHTML(m.email)} · ${m.role} · ${escapeHTML(s.players.find((p) => p.id === m.player)?.name || "Unlinked")}</button>`).join("")}<form class="manage" id="members"><input required name="email" type="email" placeholder="Google email"><select aria-label="Role" name="role">${["member", "admin", "owner", "revoke"].map((r) => `<option>${r}</option>`).join("")}</select><select aria-label="Linked player" name="player"><option value="">Unlinked</option>${s.players.map((p) => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join("")}</select><button class="primary">Save access</button></form></section>` : ""}`;
}

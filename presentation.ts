import {
  createElement,
  House,
  CalendarDays,
  Shuffle,
  IdCard,
  Users,
  Moon,
  Sun,
  Trophy,
  Plus,
  Download,
  Camera,
  ArrowRight,
  ChartNoAxesCombined,
} from "lucide";
import { card, type stats } from "./engine.ts";

const doc = document.documentElement;
try {
  doc.dataset.mode = localStorage.getItem("borb-mode") || "";
} catch {}
const dark = () =>
  doc.dataset.mode
    ? doc.dataset.mode === "dark"
    : matchMedia("(prefers-color-scheme:dark)").matches;
if (!doc.dataset.mode) doc.dataset.mode = dark() ? "dark" : "light";
function glyph(icon: typeof Moon) {
  const svg = createElement(icon);
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
function refresh() {
  const toggle = document.querySelector<HTMLButtonElement>("[data-cmd=theme]")!;
  toggle.setAttribute("aria-label", dark() ? "Light mode" : "Dark mode");
  toggle.replaceChildren(glyph(dark() ? Sun : Moon));
}
export function theme() {
  doc.dataset.mode = dark() ? "light" : "dark";
  try {
    localStorage.setItem("borb-mode", doc.dataset.mode);
  } catch {}
  refresh();
}
export function enhance(
  root: HTMLElement,
  view: string,
  all: ReturnType<typeof stats>[],
  names: string[],
  focus: number,
  winners: number[],
) {
  root.dataset.screen = view;
  const header = root.querySelector("header")!;
  header.insertAdjacentHTML(
    "beforeend",
    '<button data-cmd="theme" class="plain"></button>',
  );
  refresh();
  const icons: Record<string, typeof Moon> = {
    Home: House,
    Games: CalendarDays,
    Shuffle,
    Cards: IdCard,
    Stats: ChartNoAxesCombined,
    League: Users,
    start: Plus,
    export: Download,
  };
  for (const b of root.querySelectorAll<HTMLButtonElement>(
    "button[data-cmd]",
  )) {
    const command = b.dataset.cmd!,
      icon = icons[command];
    if (icon) {
      if (command === "start" || command === "Shuffle")
        b.textContent = b.textContent!.replace(/^[＋⇄] /, "");
      b.prepend(glyph(icon));
    }
    if (b.closest("nav") && b.classList.contains("on"))
      b.setAttribute("aria-current", "page");
  }
  root.querySelector(".upload")?.prepend(glyph(Camera));
  if (view === "Home") {
    const [board, latest] = root.querySelectorAll(".dashboard section");
    const metric = board.querySelector(".on")!.textContent!;
    board
      .querySelector(".bar")!
      .insertAdjacentHTML(
        "afterend",
        `<div class="column-names"><small>Rank / Player</small><small>GP</small><small>${metric}</small></div>`,
      );
    for (const row of board.querySelectorAll(".list")) {
      const gp = row.querySelector(".tail")!;
      gp.textContent = gp.textContent!.replace(" GP", "");
    }
    const top = all
      .filter((p) => p.n)
      .sort((a, b) => b.m - a.m || b.g - a.g)[0];
    if (top) {
      latest.insertAdjacentHTML(
        "beforeend",
        `<section class="spotlight"><div class="split"><h2>Player spotlight</h2><small>${top.m} MOTM</small></div><button data-cmd="card ${top.id}" class="plain"><canvas data-id="${top.id}"></canvas><span>View ${names[top.id]}’s profile</span></button></section>`,
      );
      latest.querySelector(".spotlight span")!.append(glyph(ArrowRight));
    }
  }
  if (view === "Cards") {
    const p = all[focus],
      rating = card(p, all),
      section = root.querySelector(".profile section")!;
    section.innerHTML = `<small>${rating ? rating.tier + " / " + rating.ovr + " OVR" : "Unrated"} · ${p.n} games</small><h1>${names[focus]}</h1><p>${rating ? rating.role + " · Top trait: " + rating.top : "Requires two players with five games each."}</p><div class="totals">${[
      ["Goals", p.g],
      ["Assists", p.a],
      ["Saves", p.s],
      ["MOTM", p.m],
    ]
      .map(([k, v]) => `<div><strong>${v}</strong><small>${k}</small></div>`)
      .join(
        "",
      )}</div><div class="split"><strong>${p.w}W · ${p.d}D · ${p.l}L</strong><span class="form">${p.form
      .slice(0, 5)
      .map((o) => `<b>${o}</b>`)
      .join(
        "",
      )}</span></div><details><summary>Card tiers</summary><p>Bronze below 75 · Silver 75–79 · Gold 80–89 · Platinum 90+</p></details>`;
  }
  if (view === "Report" && winners.length) {
    const hero = root.querySelector(".hero")!;
    hero.classList.add("award");
    hero.querySelector("small")!.prepend(glyph(Trophy));
    hero.insertAdjacentHTML(
      "beforeend",
      `<div class="prizes">${winners.map((id) => `<button class="plain" data-cmd="card ${id}"><canvas data-id="${id}"></canvas></button>`).join("")}</div>`,
    );
    root.querySelector(".field")!.after(hero);
  }
  if (view === "Deal") {
    for (const b of root.querySelectorAll<HTMLElement>(".chip")) {
      const id = Number(b.dataset.cmd!.split(" ")[1]);
      const r = card(all[id], all);
      b.dataset.tier = r?.tier ?? "Unrated";
      b.insertAdjacentHTML("beforeend", `<strong>${r?.ovr ?? "–"}</strong>`);
      const wrap = b.parentElement!;
      if (
        wrap.classList.contains("deal") &&
        !matchMedia("(prefers-reduced-motion:reduce)").matches
      ) {
        const box = b.getBoundingClientRect();
        wrap.animate(
          [
            {
              transform: `translate(${innerWidth / 2 - box.left - box.width / 2}px,${190 - box.top}px) scale(.55) rotateY(170deg)`,
              opacity: 0,
            },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: 440,
            delay: Math.min(parseFloat(wrap.style.animationDelay), 900),
            fill: "backwards",
            easing: "cubic-bezier(.2,.65,.22,1)",
          },
        );
      }
    }
  }
}

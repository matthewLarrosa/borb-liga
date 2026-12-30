import { logo } from "./portrait.ts";
import { ArrowRight, LockKeyhole, RefreshCw, createElement } from "lucide";

const pitch = `<svg class="playbook" viewBox="0 0 560 480" fill="none" aria-hidden="true">
  <defs>
    <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#ffffff" opacity=".15"/></pattern>
    <g id="marker" stroke="#fafafa" stroke-width="5"><circle r="12" fill="#151719"/></g>
    <path id="opponent" d="M-9-9 9 9M-9 9 9-9" stroke="#9fa4ac" stroke-width="5" stroke-linecap="round"/>
  </defs>
  <rect width="560" height="480" fill="url(#dots)"/>
  <g transform="rotate(-12 280 240)">
    <g stroke="#53565b" stroke-width="2">
      <rect x="-220" y="42" width="716" height="396"/><path d="M138 42V438M496 120H379V360H496M496 182H450V298H496M496 207H510V273H496M379 190a65 65 0 0 0 0 100M480 42a16 16 0 0 0 16 16M480 438a16 16 0 0 1 16-16"/>
      <circle cx="138" cy="240" r="66"/><circle cx="138" cy="240" r="3" fill="#53565b"/><circle cx="417" cy="240" r="3" fill="#53565b"/>
    </g>
    <use href="#opponent" x="225" y="180"/><use href="#opponent" x="310" y="285"/><use href="#opponent" x="388" y="167"/><use href="#opponent" x="456" y="250"/>
    <path d="M137 341 274 123 402 277" stroke="#92b0ff" stroke-width="4" stroke-dasharray="9 9"/>
    <path d="M401 277Q437 215 486 222m-14-13 15 13-17 11" stroke="#92b0ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <use href="#marker" x="137" y="341"/><use href="#marker" x="274" y="123"/><use href="#marker" x="272" y="379"/>
    <circle cx="402" cy="277" r="24" fill="#92b0ff" opacity=".18"/><circle cx="402" cy="277" r="12" fill="#92b0ff" stroke="#151719" stroke-width="3"/>
  </g></svg>`;
const google = `<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.63Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.95v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.96 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.95a9 9 0 0 0 0 8.08Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A8.66 8.66 0 0 0 9 0 9 9 0 0 0 .95 4.96l3.01 2.33A5.32 5.32 0 0 1 9 3.58Z"/></svg>`;

export function welcome(root: HTMLElement, signedOut: boolean) {
  const online = navigator.onLine;
  const login = signedOut && online;
  document.title = "Borb Liga · " + (login ? "Sign in" : "League access");
  root.className = "welcome";
  root.innerHTML = `<div class="gate">
   <div class="cover"><div class="wordmark"><img src="${logo}" alt="">Borb Liga</div>${pitch}<div class="caption">Pickup soccer <span></span> Matchbook</div></div>
   <div class="entry-panel"><div>
   <small class="private-label">Private league</small>
   <h1>${login ? "Welcome back." : online ? "League unavailable." : "You’re offline."}</h1>
   <p>${login ? "Use the Google account your league admin added to the roster." : online ? "We couldn’t load your league. Try again in a moment or explore the demo." : "Reconnect to open your league and recover saved drafts."}</p>
   <a class="access" href="${login ? "/auth/google" : "/league"}">${login ? google + "Sign in with Google" : "Retry connection"}</a>
   <div class="separator">or</div>
   <a class="demo-link" href="/demo">Enter demo</a>
   <p class="demo-note">Sample players and games. No sign-in needed.</p>
   </div></div></div>`;
  for (const [selector, icon] of [
    [".private-label", LockKeyhole],
    [".demo-link", ArrowRight],
    [".access", RefreshCw],
  ] as const) {
    if (selector === ".access" && login) continue;
    const svg = createElement(icon);
    svg.setAttribute("aria-hidden", "true");
    root.querySelector(selector)!.append(svg);
  }
}

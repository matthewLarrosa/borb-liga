import type { stats, card } from "./engine.ts";
export const logo = new URL("./assets/borb.png", import.meta.url).href;
const icon = document.createElement("link");
icon.rel = "icon";
icon.href = logo;
document.head.append(icon);
const crest = new Image();
crest.src = logo;
const metals = {
  Bronze: ["#351908", "#ad643f", "#ffc596", "#8b472c", "#ffedce"],
  Silver: ["#202630", "#929ca9", "#e8edf1", "#83909e", "#ffffff"],
  Gold: ["#362004", "#bd8123", "#ffdb78", "#946119", "#fff5c2"],
  Platinum: ["#101f40", "#8497d2", "#b8ecf4", "#667ab5", "#fffaff"],
  Unrated: ["#262626", "#a6a6a6", "#ddd", "#757575", "#fff"],
};
export async function paintCard(
  canvas: HTMLCanvasElement,
  p: ReturnType<typeof stats>,
  rating: ReturnType<typeof card>,
  name: string,
  season: string,
  league: string,
  photo?: string,
) {
  const tier = rating?.tier ?? "Unrated";
  canvas.dataset.tier = tier;
  canvas.width = 1260;
  canvas.height = 1680;
  canvas.setAttribute(
    "aria-label",
    `${name}, ${tier}, ${rating?.ovr ?? "no rating"}, ${p.n} games`,
  );
  const pic = new Image();
  if (photo) pic.src = photo;
  await Promise.allSettled([
    crest.decode(),
    document.fonts.ready,
    ...(photo ? [pic.decode()] : []),
  ]);
  const c = canvas.getContext("2d")!;
  c.scale(3, 3);
  c.textAlign = "center";
  const [ink, mid, base, edge, glint] = metals[tier];
  const text = (
    s: string | number,
    y: number,
    size: number,
    x = 210,
    weight = 650,
    max = 310,
    color = ink,
  ) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px ${size >= 20 ? "-apple-system,BlinkMacSystemFont,system-ui" : '"Work Sans Variable",sans-serif'}`;
    c.fillText(String(s), x, y, max);
  };
  function sheen(colors: string[], vertical = false) {
    const g = c.createLinearGradient(
      0,
      0,
      vertical ? 0 : 420,
      vertical ? 560 : 260,
    );
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  }
  const shield = new Path2D(
    "M210 7 Q295 7 365 41 Q366 70 401 81 L401 391 Q401 459 336 486 L210 551 L84 486 Q19 459 19 391 L19 81 Q54 70 55 41 Q125 7 210 7 Z",
  );
  c.lineJoin = "round";
  c.lineWidth = 10;
  c.strokeStyle = sheen([edge, glint, mid, glint, edge, glint, mid]);
  c.stroke(shield);
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.stroke(shield);
  c.clip(shield);
  c.fillStyle = sheen([glint, base, mid, base, glint, base, mid], true);
  c.fillRect(0, 0, 420, 560);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = i % 2 ? "#ffffff23" : "#00000009";
    c.beginPath();
    c.moveTo(250, 260);
    for (const a of [i, i + 0.58])
      c.lineTo(
        250 + 560 * Math.cos((a * Math.PI) / 20),
        260 + 560 * Math.sin((a * Math.PI) / 20),
      );
    c.fill();
  }
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(420, 0);
      c.scale(-1, 1);
    }
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = i % 2 ? glint : edge;
      c.globalAlpha = 0.55;
      c.lineWidth = i === 0 ? 6 : 1;
      c.stroke(
        new Path2D(`M${10 + i * 5} 98 L${10 + i * 5} 372 L${115 + i * 4} 477`),
      );
    }
    c.restore();
  }
  c.lineWidth = 8;
  c.strokeStyle = glint;
  c.stroke(shield);
  c.lineWidth = 4;
  c.strokeStyle = edge;
  c.stroke(shield);
  text(league.toUpperCase(), 47, 14, 210, 740, 218);
  text(rating?.ovr ?? "–", 135, 63, 94, 660, 105);
  text("OVR", 156, 14, 94);
  text(tier.toUpperCase(), 179, 14, 94, 730);
  if (crest.naturalWidth) c.drawImage(crest, 71, 195, 46, 46);
  if (pic.naturalWidth) {
    const layer = document.createElement("canvas");
    layer.width = layer.height = 696;
    const l = layer.getContext("2d")!;
    l.drawImage(pic, 0, 0, 696, 696);
    l.globalCompositeOperation = "destination-in";
    const mask = l.createRadialGradient(348, 332, 215, 348, 332, 352);
    mask.addColorStop(0, "#000");
    mask.addColorStop(1, "transparent");
    l.fillStyle = mask;
    l.fillRect(0, 0, 696, 696);
    c.drawImage(layer, 139, 52, 232, 232);
  } else {
    c.save();
    c.globalAlpha = 0.12;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(254, 163, 99, 0, 2 * Math.PI);
    c.fill();
    c.restore();
    text(name.slice(0, 2).toUpperCase(), 195, 94, 254, 600, 176);
  }
  c.fillStyle = sheen([mid, base, glint, base, mid]);
  c.fillRect(20, 270, 380, 66);
  c.fillStyle = edge;
  c.fillRect(20, 270, 380, 1);
  text(name.toUpperCase(), 305, 33, 210, 720, 302);
  text(`${p.n} GP   /   ${rating?.role.toUpperCase() ?? "UNRATED"}`, 326, 13);
  c.fillStyle = ink;
  c.fillRect(20, 336, 380, 105);
  c.fillStyle = base;
  c.fillRect(209.5, 348, 1, 81);
  Object.entries(
    rating?.attrs ?? {
      SCO: "–",
      DEF: "–",
      WIN: "–",
      IMP: "–",
      CRE: "–",
      CONS: "–",
    },
  ).forEach(([key, v], i) => {
    const x = i % 2 ? 259 : 98,
      y = 367 + Math.floor(i / 2) * 30;
    text(v, y, 23, x, 680, 50, glint);
    text(key, y - 2, 14, x + 48, 620, 52, base);
  });
  text(`${p.w}W  ${p.d}D  ${p.l}L    /    ${p.m} MOTM`, 462, 14);
  text(`${p.g} G    ${p.a} A    ${p.s} S`, 482, 13);
  text(season || "CAREER", 507, 12);
  c.fillStyle = ink;
  c.fillRect(207, 518, 6, 6);
  canvas.dataset.ready = "yes";
}
export function chooseCrop(img: HTMLImageElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<h2>Frame your portrait</h2><p>Drag to position, or adjust the sliders.</p><canvas width="800" height="800"></canvas>${["Zoom", "Horizontal", "Vertical"].map((s, i) => `<label>${s}<input aria-label="${s}" type="range" min="${i ? 0 : 100}" max="${i ? 100 : 300}" value="${i ? 50 : 110}"></label>`).join("")}<form method="dialog" class="bar"><button value="cancel">Cancel</button><button class="primary" value="ok">Use photo</button></form>`;
    document.body.append(d);
    const c = d.querySelector("canvas")!,
      ctx = c.getContext("2d")!,
      [zoom, x, y] = d.querySelectorAll("input");
    const side = () => (Math.min(img.width, img.height) * 100) / +zoom.value;
    function preview() {
      const s = side();
      ctx.clearRect(0, 0, 800, 800);
      ctx.drawImage(
        img,
        ((img.width - s) * +x.value) / 100,
        ((img.height - s) * +y.value) / 100,
        s,
        s,
        0,
        0,
        800,
        800,
      );
    }
    d.oninput = preview;
    c.onpointerdown = (e) => c.setPointerCapture(e.pointerId);
    c.onpointermove = (e) => {
      if (!c.hasPointerCapture(e.pointerId)) return;
      const k = (side() * 100) / c.clientWidth;
      x.valueAsNumber -= (e.movementX * k) / Math.max(1, img.width - side());
      y.valueAsNumber -= (e.movementY * k) / Math.max(1, img.height - side());
      preview();
    };
    d.onclose = () => {
      if (d.returnValue !== "ok") {
        d.remove();
        resolve(null);
        return;
      }
      // Encode this bounded 800px crop before removing the dialog; idle canvas callbacks can stall in hidden tabs.
      try {
        const raw = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        resolve(new Blob([bytes], { type: "image/png" }));
      } catch {
        resolve(null);
        alert("Could not save the crop. Try another image.");
      } finally {
        d.remove();
      }
    };
    preview();
    d.showModal();
  });
}

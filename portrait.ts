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
  photo?: string | HTMLCanvasElement,
  fade = true,
) {
  const tier = rating?.tier ?? "Unrated";
  canvas.dataset.tier = tier;
  const scale = photo instanceof HTMLCanvasElement ? 2 : 3;
  if (canvas.width !== 420 * scale || canvas.height !== 560 * scale) {
    canvas.width = 420 * scale;
    canvas.height = 560 * scale;
  }
  canvas.setAttribute(
    "aria-label",
    `${name}, ${tier}, ${rating?.ovr ?? "no rating"}, ${p.n} games`,
  );
  const pic = new Image();
  if (typeof photo === "string") pic.src = photo;
  if (!(photo instanceof HTMLCanvasElement))
    await Promise.allSettled([
      crest.decode(),
      document.fonts.ready,
      ...(photo ? [pic.decode()] : []),
    ]);
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.scale(scale, scale);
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
  if (photo instanceof HTMLCanvasElement || pic.naturalWidth) {
    let source = photo instanceof HTMLCanvasElement ? photo : pic;
    if (fade) {
      const layer = document.createElement("canvas");
      layer.width = layer.height = 696;
      const l = layer.getContext("2d")!;
      l.drawImage(source, 0, 0, 696, 696);
      soften(l);
      source = layer;
    }
    c.drawImage(source, 139, 52, 232, 232);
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
  c.restore();
  canvas.dataset.ready = "yes";
}
function soften(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(348, 332, 215, 348, 332, 352);
  mask.addColorStop(0, "#000");
  mask.addColorStop(1, "transparent");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 696, 696);
  ctx.restore();
}
export function chooseCrop(
  img: HTMLImageElement,
  details: [
    ReturnType<typeof stats>,
    ReturnType<typeof card>,
    string,
    string,
    string,
  ],
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "frame";
    d.setAttribute("aria-labelledby", "frame-title");
    d.innerHTML = `<h2 id="frame-title">Frame your portrait</h2><p>Drag the photo on the card or use the sliders.</p><canvas></canvas>${["Zoom", "Horizontal", "Vertical"].map((s, i) => `<label>${s}<input aria-label="${s}" type="range" min="${i ? 0 : 25}" max="${i ? 100 : 300}" value="${i ? 50 : 110}"></label>`).join("")}<label>Circular fade<input type="checkbox" checked></label><p>Turn off for transparent cutouts.</p><form method="dialog" class="bar"><button value="cancel">Cancel</button><button class="primary" value="ok">Use photo</button></form>`;
    document.body.append(d);
    const c = d.querySelector("canvas")!,
      crop = document.createElement("canvas"),
      ctx = crop.getContext("2d")!,
      [zoom, x, y, fade] = d.querySelectorAll("input");
    crop.width = crop.height = 696;
    function geometry() {
      const scale =
        (696 * zoom.valueAsNumber) / 100 / Math.min(img.width, img.height);
      const w = img.width * scale,
        h = img.height * scale;
      return {
        w,
        h,
        dx: Math.max(348, Math.abs(696 - w)),
        dy: Math.max(348, Math.abs(696 - h)),
      };
    }
    function preview() {
      const { w, h, dx, dy } = geometry();
      ctx.clearRect(0, 0, 696, 696);
      ctx.drawImage(
        img,
        (696 - w) / 2 + (dx * (x.valueAsNumber - 50)) / 100,
        (696 - h) / 2 + (dy * (y.valueAsNumber - 50)) / 100,
        w,
        h,
      );
      if (fade.checked) soften(ctx);
      void paintCard(c, ...details, crop, false);
    }
    d.oninput = preview;
    let startX = 0,
      startY = 0,
      originX = 0,
      originY = 0;
    c.onpointerdown = (e) => {
      if (!e.isPrimary) return;
      c.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      originX = x.valueAsNumber;
      originY = y.valueAsNumber;
    };
    c.onpointermove = (e) => {
      if (!e.isPrimary || !c.hasPointerCapture(e.pointerId)) return;
      const { dx, dy } = geometry(),
        k = (1260 * 100) / c.getBoundingClientRect().width;
      x.valueAsNumber = originX + ((e.clientX - startX) * k) / dx;
      y.valueAsNumber = originY + ((e.clientY - startY) * k) / dy;
      preview();
    };
    d.onclose = () => {
      if (d.returnValue !== "ok") {
        d.remove();
        resolve(null);
        return;
      }
      // Save the portrait layer only, never the card or its stats.
      try {
        const raw = atob(crop.toDataURL("image/png").split(",")[1]);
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

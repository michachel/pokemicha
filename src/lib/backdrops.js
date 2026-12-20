// Fonds à mettre derrière le préféré d'une génération, dessinés au canvas (pas d'image externe).
// Le même dessin sert sur la page (en image de fond) et dans l'image exportée.
import { TYPE_COLORS } from "./types";
import { drawScene, REGIONS, W as SW, H as SH } from "./pixelScene";

export { REGIONS };

export const BACKDROPS = {
  none: "Aucun",
  type: "Couleur de son type",
  sky: "Ciel",
  ocean: "Océan",
  forest: "Forêt",
  meadow: "Prairie",
  volcano: "Volcan",
  snow: "Neige",
  desert: "Désert",
  night: "Nuit étoilée",
  cave: "Grotte",
};

// Hasard reproductible : le même fond donne toujours le même dessin.
function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function grad(ctx, x, y, h, stops) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function hills(ctx, x, y, w, h, base, amp, color, seed) {
  const r = rng(seed);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let i = 0; i <= 8; i++) ctx.lineTo(x + (w * i) / 8, y + h * base - r() * h * amp);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
function dots(ctx, x, y, w, h, n, size, color, seed) {
  const r = rng(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(x + r() * w, y + r() * h, size * (0.4 + r() * 0.8), 0, Math.PI * 2);
    ctx.fill();
  }
}

// Dessine le fond `kind` dans le rectangle donné. `type` : type principal du Pokémon (pour « Couleur de son type »).
export function drawBackdrop(ctx, kind, x, y, w, h, type) {
  if (!kind || kind === "none") return;
  if (REGIONS[kind]) { drawRegion(ctx, kind, x, y, w, h); return; }
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  switch (kind) {
    case "type": {
      const c = TYPE_COLORS[type] || "#9FA19F";
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#ffffff"], [1, c]]); ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.18; dots(ctx, x, y, w, h, 14, Math.min(w, h) / 6, "#ffffff", 7); ctx.globalAlpha = 1;
      break;
    }
    case "sky":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#5aa9e6"], [1, "#d8efff"]]); ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.85; dots(ctx, x, y + h * 0.1, w, h * 0.5, 18, Math.min(w, h) / 9, "#ffffff", 3); ctx.globalAlpha = 1;
      break;
    case "ocean":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#9fd8f5"], [0.4, "#2f86c9"], [1, "#0b3d6b"]]); ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.25; dots(ctx, x, y + h * 0.4, w, h * 0.6, 22, Math.min(w, h) / 30, "#ffffff", 11); ctx.globalAlpha = 1;
      break;
    case "forest":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#cfe8b8"], [1, "#6fae5a"]]); ctx.fillRect(x, y, w, h);
      hills(ctx, x, y, w, h, 0.55, 0.35, "#3f7d3a", 5);
      hills(ctx, x, y, w, h, 0.8, 0.25, "#2a5a29", 9);
      break;
    case "meadow":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#8ccaf0"], [0.6, "#e6f6ff"], [0.6, "#8fd16a"], [1, "#5ea845"]]); ctx.fillRect(x, y, w, h);
      dots(ctx, x, y + h * 0.65, w, h * 0.35, 16, Math.min(w, h) / 45, "#ffe066", 13);
      break;
    case "volcano":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#3a1410"], [0.6, "#b8401c"], [1, "#f7a23b"]]); ctx.fillRect(x, y, w, h);
      hills(ctx, x, y, w, h, 0.85, 0.3, "#241010", 21);
      ctx.globalAlpha = 0.7; dots(ctx, x, y, w, h * 0.7, 16, Math.min(w, h) / 50, "#ffcf6b", 17); ctx.globalAlpha = 1;
      break;
    case "snow":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#cfe3f5"], [1, "#ffffff"]]); ctx.fillRect(x, y, w, h);
      hills(ctx, x, y, w, h, 0.85, 0.15, "#eef5fb", 4);
      dots(ctx, x, y, w, h, 40, Math.min(w, h) / 60, "#ffffff", 23);
      break;
    case "desert":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#fbd38d"], [1, "#f6e7c1"]]); ctx.fillRect(x, y, w, h);
      hills(ctx, x, y, w, h, 0.8, 0.2, "#e2b36b", 31);
      hills(ctx, x, y, w, h, 0.92, 0.12, "#d39a4f", 37);
      break;
    case "night":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#0b1033"], [1, "#2b2f6b"]]); ctx.fillRect(x, y, w, h);
      dots(ctx, x, y, w, h, 50, Math.min(w, h) / 120, "#ffffff", 41);
      ctx.beginPath(); ctx.arc(x + w * 0.8, y + h * 0.2, Math.min(w, h) * 0.08, 0, Math.PI * 2); ctx.fillStyle = "#f7f1c6"; ctx.fill();
      break;
    case "cave":
      ctx.fillStyle = grad(ctx, x, y, h, [[0, "#2b2520"], [1, "#6b5a48"]]); ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.35; dots(ctx, x, y, w, h, 12, Math.min(w, h) / 10, "#8a7560", 47); ctx.globalAlpha = 1;
      break;
    default: break;
  }
  ctx.restore();
}

// Décor de région : la première image du décor animé, agrandie sans lissage et recadrée.
function drawRegion(ctx, kind, x, y, w, h) {
  const c = document.createElement("canvas");
  c.width = SW; c.height = SH;
  drawScene(c.getContext("2d"), kind, 0);
  const s = Math.max(w / SW, h / SH), sw = w / s, sh = h / s;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Bande étroite (bandeau) : on garde le milieu du décor, là où sont les monuments.
  const sy = Math.min(SH - sh, Math.max(0, SH * 0.62 - sh / 2));
  ctx.drawImage(c, (SW - sw) / 2, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

// Version image de fond pour la page (mise en cache).
const cache = new Map();
export function backdropURL(kind, type) {
  if (!kind || kind === "none") return null;
  const key = `${kind}:${kind === "type" ? type : ""}`;
  if (!cache.has(key)) {
    const c = document.createElement("canvas");
    c.width = 600; c.height = 300;
    drawBackdrop(c.getContext("2d"), kind, 0, 0, 600, 300, type);
    cache.set(key, c.toDataURL("image/png"));
  }
  return cache.get(key);
}
// Fonds sombres : le texte posé dessus passe en blanc.
export const DARK_BACKDROPS = new Set(["volcano", "night", "cave", "ocean", "unova", "kalos"]);

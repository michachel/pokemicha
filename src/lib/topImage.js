// Image de « Mon top » sur une seule page en paysage : le podium à gauche, puis les 9 générations en grille 3 × 3.
// Dans chaque génération, le préféré est mis en avant en grand, à côté de tous les favoris.
import { sprite, artwork } from "./data";
import { inkOn } from "../components/ui";
import { genLabel, slotLabel, slotColor } from "../components/MyTop";
import { drawBackdrop, DARK_BACKDROPS } from "./backdrops";
import { regionOfGen } from "./pixelScene";

const W = 3200, H = 1780, PAD = 48;
const TITLE_H = 130, FOOT_H = 50;
const PODIUM_W = 600, GAP = 24;
const PANEL_W = (W - PAD * 2 - PODIUM_W - GAP * 3) / 3;
const PANEL_H = (H - PAD * 2 - TITLE_H - FOOT_H - GAP * 2) / 3;
const COLS = 9;
const PAPER = "#edf0f4", INK = "#141821", INK2 = "#566072", GOLD = "#b8902a", SILVER = "#8d97a8", BRONZE = "#a86b3c";
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif', BODY = '"Barlow", system-ui, sans-serif';
const SHORT = {
  legend: "Légendaire", sublegend: "Lég. mineur", mythical: "Fabuleux", mega: "Méga", primal: "Primo",
  gmax: "Gigamax", ub: "Chimère", paradox: "Paradoxe",
};

function load(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Texte qui tient dans la largeur : on réduit la taille, puis on coupe avec « … ».
function fitText(ctx, text, max, weight, size, min, family = BODY) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; } while (ctx.measureText(text).width > max && --s > min);
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Texte blanc bien lisible sur un décor : contour sombre puis remplissage.
function outlined(ctx, text, x, y, fill = "#fff", stroke = "rgba(20, 24, 33, .85)", width = 8) {
  ctx.lineJoin = "round"; ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// Petite étiquette blanche arrondie sous un nom posé sur un décor.
function chip(ctx, text, cx, y, max, size) {
  const t = fitText(ctx, text, max, 700, size, 10);
  const w = ctx.measureText(t).width + 16;
  ctx.fillStyle = "rgba(255, 255, 255, .92)"; roundRect(ctx, cx - w / 2, y - 3, w, size + 8, 8); ctx.fill();
  ctx.fillStyle = INK; ctx.fillText(t, cx, y);
}
// Rayons dorés autour d'un point.
function rays(ctx, cx, cy, r, n = 24) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, "rgba(255, 228, 140, .55)"); g.addColorStop(1, "rgba(255, 228, 140, 0)");
  ctx.fillStyle = g;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = a + Math.PI / n;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
const regionBg = (top, gen) => { const bg = top[gen]?.bg; return bg && bg !== "none" ? bg : regionOfGen(gen); };

function drawImg(ctx, img, x, y, size, smooth) {
  if (!img) return;
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(img, x, y, size, size);
  ctx.imageSmoothingEnabled = false;
}

export async function drawTopImage({ top, byId, gens, podium }) {
  const blocks = gens.map(({ gen, slots }) => ({
    gen,
    best: byId.get(top[gen]?.best),
    cells: slots.filter(s => top[gen]?.[s] != null && byId.get(top[gen][s])).map(s => ({ slot: s, p: byId.get(top[gen][s]), p2: byId.get(top[gen][`${s}~2`]) })),
  }));

  // Images : illustrations pour le podium et les préférés, sprites pour les cases.
  const urls = new Map();
  for (const id of podium) if (byId.get(id)) urls.set(`a${id}`, artwork(id));
  for (const b of blocks) {
    if (b.best) urls.set(`a${b.best.id}`, artwork(b.best.id));
    for (const c of b.cells) { urls.set(`s${c.p.id}`, sprite(c.p.id)); if (c.p2) urls.set(`s${c.p2.id}`, sprite(c.p2.id)); }
  }
  const imgs = new Map(await Promise.all([...urls].map(async ([k, u]) => [k, await load(u)])));
  for (const [k, v] of imgs) if (!v && k.startsWith("a")) imgs.set(k, await load(sprite(Number(k.slice(1)))));

  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "top";
  // Tout le fond : le décor de la région du champion.
  const champ = byId.get(podium[0]);
  drawBackdrop(ctx, regionBg(top, champ?.gen ?? blocks.find(b => b.best)?.gen ?? 1), 0, 0, W, H, champ?.types[0]);
  ctx.fillStyle = "rgba(10, 14, 30, .12)"; ctx.fillRect(0, 0, W, H);

  ctx.font = `800 96px ${DISPLAY}`;
  outlined(ctx, "Mon top Pokémon", PAD, PAD, "#fff", "rgba(20, 24, 33, .9)", 14);

  // ── Podium (colonne de gauche) ──
  const px = PAD, py = PAD + TITLE_H, ph = H - PAD * 2 - TITLE_H - FOOT_H;
  const pg = ctx.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, "#3a2a7a"); pg.addColorStop(0.55, "#2a3f9a"); pg.addColorStop(1, "#1d2a66");
  ctx.fillStyle = pg; roundRect(ctx, px, py, PODIUM_W, ph, 20); ctx.fill();
  ctx.save(); roundRect(ctx, px, py, PODIUM_W, ph, 20); ctx.clip(); rays(ctx, px + PODIUM_W / 2, py + 260, 520); ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = GOLD; roundRect(ctx, px, py, PODIUM_W, ph, 20); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `800 48px ${DISPLAY}`; ctx.fillText("Mon podium", px + 28, py + 24);
  const place = (i, cx, top, size, color) => {
    const p = byId.get(podium[i]);
    ctx.fillStyle = color; roundRect(ctx, cx - size / 2 - 10, top, size + 20, size + 96, 18); ctx.fill();
    ctx.fillStyle = "#fff"; roundRect(ctx, cx - size / 2, top + 10, size, size, 12); ctx.fill();
    if (p) drawImg(ctx, imgs.get(`a${p.id}`), cx - size / 2, top + 10, size, true);
    ctx.textAlign = "center";
    ctx.fillStyle = inkOn(color); ctx.font = `800 34px ${DISPLAY}`;
    ctx.fillText(["1er", "2e", "3e"][i], cx, top + size + 16);
    ctx.fillText(p ? fitText(ctx, p.name, size, 700, 28, 16) : "—", cx, top + size + 54);
    ctx.textAlign = "left";
  };
  place(0, px + PODIUM_W / 2, py + 96, 330, GOLD);
  place(1, px + PODIUM_W / 4 + 8, py + 560, 220, SILVER);
  place(2, px + PODIUM_W * 3 / 4 - 8, py + 560, 220, BRONZE);

  // Sous le podium : le préféré de chaque génération, en petit.
  const ly = py + 920;
  ctx.fillStyle = "#fff"; ctx.font = `800 36px ${DISPLAY}`; ctx.fillText("Préférés par génération", px + 28, ly);
  const lw = (PODIUM_W - 56) / 3, lh = (py + ph - ly - 70) / 3;
  blocks.forEach((b, i) => {
    const cx = px + 28 + (i % 3) * lw, cy = ly + 56 + Math.floor(i / 3) * lh;
    const bg = regionBg(top, b.gen);
    ctx.fillStyle = "rgba(255, 255, 255, .15)"; roundRect(ctx, cx, cy, lw - 10, lh - 10, 12); ctx.fill();
    if (b.best) {
      ctx.save(); roundRect(ctx, cx, cy, lw - 10, lh - 10, 12); ctx.clip();
      drawBackdrop(ctx, bg, cx, cy, lw - 10, lh - 10, b.best.types[0]);
      ctx.restore();
    }
    ctx.font = `800 26px ${DISPLAY}`; outlined(ctx, `${b.gen}`, cx + 10, cy + 6, "#f3c860", "rgba(20, 24, 33, .85)", 6);
    if (b.best) {
      const sz = Math.min(lh - 50, lw - 50);
      drawImg(ctx, imgs.get(`a${b.best.id}`), cx + (lw - 10 - sz) / 2, cy + 8, sz, true);
      ctx.textAlign = "center";
      chip(ctx, b.best.name, cx + (lw - 10) / 2, cy + lh - 38, lw - 40, 18);
      ctx.textAlign = "left";
    }
  });

  // ── Générations (grille 3 × 3) ──
  blocks.forEach((b, i) => {
    const x = PAD + PODIUM_W + GAP + (i % 3) * (PANEL_W + GAP);
    const y = PAD + TITLE_H + Math.floor(i / 3) * (PANEL_H + GAP);
    // Bandeau avec le décor de la région, puis le fond blanc des favoris.
    ctx.fillStyle = "rgba(255, 255, 255, .93)"; roundRect(ctx, x, y, PANEL_W, PANEL_H, 18); ctx.fill();
    ctx.save(); roundRect(ctx, x, y, PANEL_W, PANEL_H, 18); ctx.clip();
    drawBackdrop(ctx, regionBg(top, b.gen), x, y, PANEL_W, 64, b.best?.types[0]);
    ctx.restore();
    ctx.font = `800 40px ${DISPLAY}`;
    outlined(ctx, genLabel(b.gen), x + 22, y + 12, "#fff", "rgba(20, 24, 33, .85)", 8);

    // Les favoris en cases ; le préféré a un cadre doré et une médaille.
    const fx = x + 18, fy = y + 70, fh = PANEL_H - 88;
    const gx = fx, gw = x + PANEL_W - 16 - gx;
    const rows = Math.max(1, Math.ceil(b.cells.length / COLS));
    const cw = gw / COLS, chh = Math.min(140, fh / rows);
    if (!b.cells.length) {
      ctx.fillStyle = INK2; ctx.font = `500 22px ${BODY}`;
      ctx.fillText("Pas encore de favoris", gx + 8, fy + 8);
    }
    b.cells.forEach((c, j) => {
      const cx = gx + (j % COLS) * cw, cy = fy + Math.floor(j / COLS) * chh;
      const w = cw - 6, h = chh - 6, color = slotColor(c.slot);
      const champ = b.best && b.best.id === c.p.id;
      ctx.fillStyle = champ ? "#fff6dc" : "#fff"; roundRect(ctx, cx, cy, w, h, 8); ctx.fill();
      // Case teintée de la couleur de son type.
      ctx.globalAlpha = 0.16; ctx.fillStyle = color; roundRect(ctx, cx, cy, w, h, 8); ctx.fill(); ctx.globalAlpha = 1;
      const cbg = champ ? top[b.gen]?.bg : null;
      if (cbg && cbg !== "none") {
        ctx.save(); roundRect(ctx, cx, cy, w, h, 8); ctx.clip();
        drawBackdrop(ctx, cbg, cx, cy, w, h, c.p.types[0]);
        ctx.restore();
      }
      ctx.save(); roundRect(ctx, cx, cy, w, h, 8); ctx.clip();
      ctx.fillStyle = color; ctx.fillRect(cx, cy, w, 20);
      ctx.restore();
      if (champ) { ctx.lineWidth = 5; ctx.strokeStyle = GOLD; roundRect(ctx, cx, cy, w, h, 8); ctx.stroke(); }
      ctx.textAlign = "center";
      ctx.fillStyle = inkOn(color);
      ctx.fillText(fitText(ctx, SHORT[c.slot] ?? slotLabel(c.slot), w - 6, 700, 14, 10), cx + w / 2, cy + 3);
      const sz = Math.max(40, Math.min(88, h - 44));
      drawImg(ctx, imgs.get(`s${c.p.id}`), cx + (w - sz) / 2, cy + 21, sz, false);
      // 2e choix : petit sprite en bas à gauche de la case.
      if (c.p2) {
        const s2 = Math.max(24, Math.round(sz * 0.42));
        ctx.globalAlpha = 0.9; drawImg(ctx, imgs.get(`s${c.p2.id}`), cx + 2, cy + h - 19 - s2, s2, false); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = cbg && DARK_BACKDROPS.has(cbg) ? "#ffffff" : INK;
      ctx.fillText(fitText(ctx, c.p.name, w - 6, champ ? 800 : 600, 14, 10), cx + w / 2, cy + h - 19);
      if (champ) {
        // Médaille dorée en haut à droite.
        const mx = cx + w - 4, my = cy + 30;
        ctx.beginPath(); ctx.arc(mx, my, 17, 0, Math.PI * 2); ctx.fillStyle = GOLD; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `800 22px ${BODY}`; ctx.textBaseline = "middle";
        ctx.fillText("★", mx, my + 1); ctx.textBaseline = "top";
      }
      ctx.textAlign = "left";
    });
  });

  ctx.font = `600 22px ${BODY}`;
  outlined(ctx, `Fait avec PokéBuilder · ${(location.host + location.pathname).replace(/\/$/, "")}`, PAD, H - PAD - 24, "#fff", "rgba(20, 24, 33, .8)", 5);
  return canvas.toDataURL("image/png");
}

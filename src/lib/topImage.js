// Image de « Mon top » sur une seule page en paysage : le podium à gauche, puis les 9 générations en grille 3 × 3.
// Dans chaque génération, le préféré est mis en avant en grand, à côté de tous les favoris.
import { sprite, artwork } from "./data";
import { inkOn } from "../components/ui";
import { genLabel, slotLabel, slotColor } from "../components/MyTop";
import { drawBackdrop, DARK_BACKDROPS } from "./backdrops";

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
    cells: slots.filter(s => top[gen]?.[s] != null && byId.get(top[gen][s])).map(s => ({ slot: s, p: byId.get(top[gen][s]) })),
  }));

  // Images : illustrations pour le podium et les préférés, sprites pour les cases.
  const urls = new Map();
  for (const id of podium) if (byId.get(id)) urls.set(`a${id}`, artwork(id));
  for (const b of blocks) {
    if (b.best) urls.set(`a${b.best.id}`, artwork(b.best.id));
    for (const c of b.cells) urls.set(`s${c.p.id}`, sprite(c.p.id));
  }
  const imgs = new Map(await Promise.all([...urls].map(async ([k, u]) => [k, await load(u)])));
  for (const [k, v] of imgs) if (!v && k.startsWith("a")) imgs.set(k, await load(sprite(Number(k.slice(1)))));

  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "top";
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = INK; ctx.font = `800 96px ${DISPLAY}`;
  ctx.fillText("Mon top Pokémon", PAD, PAD);

  // ── Podium (colonne de gauche) ──
  const px = PAD, py = PAD + TITLE_H, ph = H - PAD * 2 - TITLE_H - FOOT_H;
  ctx.fillStyle = "#fff"; roundRect(ctx, px, py, PODIUM_W, ph, 20); ctx.fill();
  ctx.fillStyle = INK; ctx.font = `800 48px ${DISPLAY}`; ctx.fillText("Mon podium", px + 28, py + 24);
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
  ctx.fillStyle = INK; ctx.font = `800 36px ${DISPLAY}`; ctx.fillText("Préférés par génération", px + 28, ly);
  const lw = (PODIUM_W - 56) / 3, lh = (py + ph - ly - 70) / 3;
  blocks.forEach((b, i) => {
    const cx = px + 28 + (i % 3) * lw, cy = ly + 56 + Math.floor(i / 3) * lh;
    const bg = top[b.gen]?.bg;
    ctx.fillStyle = b.best ? "#fff6dc" : PAPER; roundRect(ctx, cx, cy, lw - 10, lh - 10, 12); ctx.fill();
    if (b.best && bg && bg !== "none") {
      ctx.save(); roundRect(ctx, cx, cy, lw - 10, lh - 10, 12); ctx.clip();
      drawBackdrop(ctx, bg, cx, cy, lw - 10, lh - 10, b.best.types[0]);
      ctx.restore();
    }
    ctx.fillStyle = bg && DARK_BACKDROPS.has(bg) ? "#f3c860" : GOLD; ctx.font = `800 26px ${DISPLAY}`; ctx.fillText(`${b.gen}`, cx + 10, cy + 6);
    if (b.best) {
      const sz = Math.min(lh - 50, lw - 50);
      drawImg(ctx, imgs.get(`a${b.best.id}`), cx + (lw - 10 - sz) / 2, cy + 8, sz, true);
      ctx.fillStyle = bg && DARK_BACKDROPS.has(bg) ? "#ffffff" : INK; ctx.textAlign = "center";
      ctx.fillText(fitText(ctx, b.best.name, lw - 24, 700, 18, 11), cx + (lw - 10) / 2, cy + lh - 36);
      ctx.textAlign = "left";
    }
  });

  // ── Générations (grille 3 × 3) ──
  blocks.forEach((b, i) => {
    const x = PAD + PODIUM_W + GAP + (i % 3) * (PANEL_W + GAP);
    const y = PAD + TITLE_H + Math.floor(i / 3) * (PANEL_H + GAP);
    ctx.fillStyle = "#fff"; roundRect(ctx, x, y, PANEL_W, PANEL_H, 18); ctx.fill();
    ctx.fillStyle = INK; ctx.font = `800 40px ${DISPLAY}`;
    ctx.fillText(genLabel(b.gen), x + 22, y + 16);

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
      ctx.fillStyle = champ ? "#fff6dc" : PAPER; roundRect(ctx, cx, cy, w, h, 8); ctx.fill();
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

  ctx.fillStyle = INK2; ctx.font = `500 22px ${BODY}`;
  ctx.fillText("Fait avec PokéBuilder · michachel.github.io/pokemicha", PAD, H - PAD - 24);
  return canvas.toDataURL("image/png");
}

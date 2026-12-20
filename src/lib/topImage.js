// Image en portrait de « Mon top » : le podium, puis chaque génération avec son préféré et ses favoris.
import { sprite, artwork } from "./data";
import { inkOn } from "../components/ui";
import { genLabel, slotLabel, slotColor } from "../components/MyTop";

const W = 1080, PAD = 48, COLS = 6;
const SHORT = { legend: "Légendaire", sublegend: "Légendaire mineur" };
const CELL_W = (W - PAD * 2) / COLS, CELL_H = 178;
const PAPER = "#edf0f4", INK = "#141821", INK2 = "#566072", GOLD = "#b8902a";
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif', BODY = '"Barlow", system-ui, sans-serif';

function load(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Texte coupé avec « … » s'il dépasse la largeur.
function fit(ctx, text, max) {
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

export async function drawTopImage({ top, byId, gens, podium }) {
  // Ce qu'on dessine : seulement les générations où il y a au moins un favori.
  const blocks = gens.map(({ gen, slots }) => ({
    gen,
    best: byId.get(top[gen]?.best),
    cells: slots.filter(s => top[gen]?.[s] != null && byId.get(top[gen][s])).map(s => ({ slot: s, p: byId.get(top[gen][s]) })),
  })).filter(b => b.cells.length);
  const podiumList = [0, 1, 2].map(i => byId.get(podium[i])).filter(Boolean);
  const hasPodium = podium.some(id => byId.get(id));

  const PODIUM_H = hasPodium ? 420 : 0;
  const blockH = b => 70 + (b.best ? 0 : 0) + Math.ceil(b.cells.length / COLS) * CELL_H + 36;
  const H = PAD + 110 + PODIUM_H + blocks.reduce((s, b) => s + blockH(b), 0) + 40;

  // Images : illustrations pour le podium et les préférés, sprites pour les cases.
  const urls = new Map();
  for (const p of podiumList) urls.set(`a${p.id}`, artwork(p.id));
  for (const b of blocks) {
    if (b.best) urls.set(`a${b.best.id}`, artwork(b.best.id));
    for (const c of b.cells) urls.set(`s${c.p.id}`, sprite(c.p.id));
  }
  const imgs = new Map(await Promise.all([...urls].map(async ([k, u]) => [k, await load(u)])));
  // Illustration manquante : on se rabat sur le sprite.
  for (const [k, v] of imgs) if (!v && k.startsWith("a")) imgs.set(k, await load(sprite(Number(k.slice(1)))));

  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  // Dessinée en double résolution pour rester nette sur téléphone.
  canvas.width = W * 2; canvas.height = H * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);

  let y = PAD;
  ctx.fillStyle = INK; ctx.font = `800 84px ${DISPLAY}`; ctx.textBaseline = "top";
  ctx.fillText("Mon top Pokémon", PAD, y);
  y += 110;

  if (hasPodium) {
    // 2e à gauche, 1er au centre (plus haut), 3e à droite.
    const order = [[1, 0], [0, 1], [2, 2]];
    const colW = (W - PAD * 2) / 3;
    const heights = [150, 110, 80];
    for (const [i, col] of order) {
      const p = byId.get(podium[i]);
      const x = PAD + col * colW;
      const stepH = heights[i], base = y + PODIUM_H - 20;
      ctx.fillStyle = i === 0 ? GOLD : i === 1 ? "#8d97a8" : "#a86b3c";
      roundRect(ctx, x + 10, base - stepH, colW - 20, stepH, 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `800 48px ${DISPLAY}`; ctx.textAlign = "center";
      ctx.fillText(["1er", "2e", "3e"][i], x + colW / 2, base - stepH + 16);
      if (p) {
        const img = imgs.get(`a${p.id}`), size = i === 0 ? 200 : 170;
        if (img) { ctx.imageSmoothingEnabled = true; ctx.drawImage(img, x + (colW - size) / 2, base - stepH - size - 40, size, size); ctx.imageSmoothingEnabled = false; }
        ctx.fillStyle = INK; ctx.font = `700 26px ${BODY}`;
        ctx.fillText(fit(ctx, p.name, colW - 16), x + colW / 2, base - stepH - 36);
      }
      ctx.textAlign = "left";
    }
    y += PODIUM_H;
  }

  for (const b of blocks) {
    ctx.fillStyle = INK; ctx.font = `800 44px ${DISPLAY}`;
    ctx.fillText(genLabel(b.gen), PAD, y + 8);
    if (b.best) {
      ctx.font = `600 24px ${BODY}`; ctx.fillStyle = GOLD; ctx.textAlign = "right";
      ctx.fillText(`Préféré : ${b.best.name}`, W - PAD, y + 18);
      ctx.textAlign = "left";
    }
    y += 70;
    b.cells.forEach((c, i) => {
      const x = PAD + (i % COLS) * CELL_W + 4, cy = y + Math.floor(i / COLS) * CELL_H;
      const w = CELL_W - 8, h = CELL_H - 10, color = slotColor(c.slot);
      const champion = b.best && b.best.id === c.p.id;
      ctx.fillStyle = "#fff"; roundRect(ctx, x, cy, w, h, 12); ctx.fill();
      ctx.lineWidth = champion ? 5 : 2; ctx.strokeStyle = champion ? GOLD : color; ctx.stroke();
      ctx.save(); roundRect(ctx, x, cy, w, h, 12); ctx.clip();
      ctx.fillStyle = color; ctx.fillRect(x, cy, w, 32);
      ctx.restore();
      ctx.fillStyle = inkOn(color); ctx.font = `700 18px ${BODY}`; ctx.textAlign = "center";
      ctx.fillText(fit(ctx, SHORT[c.slot] ?? slotLabel(c.slot), w - 12), x + w / 2, cy + 6);
      const img = imgs.get(`s${c.p.id}`);
      if (img) ctx.drawImage(img, x + (w - 104) / 2, cy + 34, 104, 104);
      // Nom long (Superdofin Forme Super) : on réduit la taille avant de couper.
      ctx.fillStyle = INK;
      let size = 19;
      do { ctx.font = `600 ${size}px ${BODY}`; } while (ctx.measureText(c.p.name).width > w - 12 && --size > 13);
      ctx.fillText(fit(ctx, c.p.name, w - 12), x + w / 2, cy + h - 30);
      ctx.textAlign = "left";
    });
    y += Math.ceil(b.cells.length / COLS) * CELL_H + 36;
  }

  ctx.fillStyle = INK2; ctx.font = `500 20px ${BODY}`;
  ctx.fillText("Fait avec PokéBuilder · michachel.github.io/pokemicha", PAD, H - 44);
  return canvas.toDataURL("image/png");
}

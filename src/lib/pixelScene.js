// Décors animés en pixel art pour le fond de la page « Mon top ».
// Tout est dessiné en petit (W×H) avec des carrés pleins, puis agrandi sans lissage.
import { TYPE_COLORS } from "./types";

export const W = 240;
export const H = 135;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
// Ciel en bandes (dégradé à paliers, comme dans les vieux jeux).
function bands(ctx, y0, y1, colors) {
  const n = colors.length, h = (y1 - y0) / n;
  colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, Math.floor(y0 + i * h), W, Math.ceil(h) + 1); });
}
function px(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
// Relief en escalier : hauteur par colonne de 4 px, défile de `shift` px.
function ridge(ctx, base, amp, color, seed, shift = 0, step = 4) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < 64; i++) pts.push(r());
  ctx.fillStyle = color;
  for (let x = 0; x < W; x += step) {
    const u = ((x + shift) / 24) % 64, i = Math.floor(u), f = u - i;
    const v = pts[i] * (1 - f) + pts[(i + 1) % 64] * f;
    const top = Math.round(base - v * amp);
    ctx.fillRect(x, top, step, H - top);
  }
}
function cloud(ctx, x, y, s, c = "#ffffff") {
  x = Math.round(x); y = Math.round(y);
  px(ctx, x, y + 2 * s, 12 * s, 3 * s, c);
  px(ctx, x + 2 * s, y, 5 * s, 3 * s, c);
  px(ctx, x + 6 * s, y + s, 4 * s, 2 * s, c);
}
const wrap = (v, m) => ((v % m) + m) % m;

// Petits « objets » animés tirés une fois pour toutes.
function makeBits(n, seed) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: r() * W, y: r() * H, s: 0.4 + r() * 0.8, p: r() * Math.PI * 2 }));
}
const BITS = makeBits(60, 99);

const SCENES = {
  sky(ctx, t) {
    bands(ctx, 0, H, ["#3b7fd1", "#4b8fdc", "#5d9fe4", "#72b0ea", "#8ac0ef", "#a6d0f3", "#c4e0f7"]);
    BITS.slice(0, 7).forEach((b, i) => cloud(ctx, wrap(b.x + t * (3 + b.s * 5), W + 60) - 50, 8 + (i * 17) % 90, i % 3 === 0 ? 2 : 1));
    // Oiseaux qui battent des ailes.
    BITS.slice(10, 14).forEach(b => {
      const x = wrap(b.x - t * 14 * b.s, W + 20) - 10, y = 20 + b.y * 0.4 + Math.sin(t * 2 + b.p) * 3;
      const up = Math.floor(t * 4 + b.p) % 2;
      px(ctx, x, y, 1, 1, "#26324a"); px(ctx, x - 2, y - up, 2, 1, "#26324a"); px(ctx, x + 1, y - up, 2, 1, "#26324a");
    });
    ridge(ctx, 128, 10, "#7cc463", 4, t * 4);
  },
  ocean(ctx, t) {
    bands(ctx, 0, 55, ["#7fc8ee", "#95d3f1", "#acdef4", "#c6e9f7"]);
    px(ctx, 180, 18, 14, 14, "#fff3b0"); px(ctx, 178, 20, 18, 10, "#fff3b0");
    BITS.slice(0, 3).forEach((b, i) => cloud(ctx, wrap(b.x + t * 4, W + 60) - 50, 6 + i * 14, 1));
    bands(ctx, 55, H, ["#3a97d4", "#2f86c9", "#2573b5", "#1c609d", "#154e85", "#0f3d6c"]);
    // Vagues qui défilent.
    for (let row = 0; row < 5; row++) {
      const y = 58 + row * 13, sp = 6 + row * 3;
      for (let x = -16; x < W + 16; x += 16) px(ctx, wrap(x + t * sp * (row % 2 ? 1 : -1), W + 16) - 8, y + Math.round(Math.sin(t * 2 + x) * 1), 6, 1, "#bfe6fb");
    }
    // Bulles.
    BITS.slice(20, 32).forEach(b => px(ctx, b.x + Math.sin(t * 3 + b.p) * 2, 112 - wrap(t * 10 * b.s + b.y, 55), 2, 2, "#d8f1ff"));
    // La plage, avec l'écume qui va et vient.
    const tide = Math.round(Math.sin(t * 1.2) * 2);
    px(ctx, 0, 112 + tide, W, 3, "#e8f7ff");
    bands(ctx, 115 + tide, H, ["#f3dfa6", "#ecd393", "#e3c47f"]);
    BITS.slice(40, 52).forEach(b => px(ctx, b.x, 120 + (b.y % 14), 1, 1, "#c9a764"));
    // Coquillages.
    px(ctx, 40, 126, 3, 2, "#ff9db5"); px(ctx, 150, 129, 3, 2, "#ffffff"); px(ctx, 205, 124, 2, 2, "#ff9db5");
  },
  forest(ctx, t) {
    bands(ctx, 0, H, ["#a8d8c0", "#b6dfc4", "#c4e6c8", "#d2eccb"]);
    const trees = (base, color, seed, shift, size) => {
      const r = rng(seed);
      for (let x = -20; x < W + 20; x += 14 * size) {
        const xx = wrap(x + shift, W + 40) - 20, h = (18 + r() * 14) * size;
        for (let k = 0; k < h; k += 2) { const w = Math.round((k / h) * 7 * size); px(ctx, xx - w, base - h + k, 2 * w + 2, 2, color); }
        px(ctx, xx, base, 2, 6, "#3d2a1c");
      }
    };
    trees(92, "#5e9e62", 3, t * 2, 1);
    ridge(ctx, 100, 4, "#4d8a51", 7, t * 2);
    trees(118, "#2f6b3a", 5, t * 5, 1.4);
    px(ctx, 0, 124, W, 11, "#24502c");
    // Lucioles qui clignotent.
    BITS.slice(0, 16).forEach(b => {
      if (Math.sin(t * 3 + b.p * 5) > 0.2) px(ctx, wrap(b.x + Math.sin(t + b.p) * 6, W), 40 + b.y * 0.6 + Math.cos(t * 1.3 + b.p) * 4, 1, 1, "#fff59a");
    });
    // Feuilles qui tombent.
    BITS.slice(30, 38).forEach(b => px(ctx, wrap(b.x + Math.sin(t * 2 + b.p) * 8 + t * 4, W), wrap(b.y + t * 12 * b.s, H), 2, 1, "#d98b3a"));
  },
  meadow(ctx, t) {
    bands(ctx, 0, 85, ["#62aee8", "#76bbec", "#8cc8f0", "#a4d5f4", "#bfe2f7"]);
    px(ctx, 0, 85, W, 40, "#bfe2f7");
    BITS.slice(0, 5).forEach((b, i) => cloud(ctx, wrap(b.x + t * (4 + i), W + 60) - 50, 6 + (i * 13) % 50, i % 2 + 1));
    ridge(ctx, 92, 14, "#8fd16a", 13, 0);
    ridge(ctx, 108, 8, "#6dbb4f", 17, 0);
    px(ctx, 0, 118, W, 17, "#5ea845");
    // Herbe qui ondule et fleurs.
    for (let x = 0; x < W; x += 3) px(ctx, x + (Math.sin(t * 2 + x * 0.3) > 0 ? 1 : 0), 115, 1, 3, "#4a9238");
    BITS.slice(10, 30).forEach((b, i) => px(ctx, b.x, 112 + (b.y % 20), 2, 2, ["#ffe066", "#ff8fab", "#ffffff"][i % 3]));
    // Papillons.
    BITS.slice(40, 44).forEach(b => {
      const x = wrap(b.x + t * 10 * b.s + Math.sin(t + b.p) * 10, W), y = 80 + Math.sin(t * 1.7 + b.p) * 14;
      const open = Math.floor(t * 6 + b.p) % 2;
      px(ctx, x - 1 - open, y, 1 + open, 2, "#ffb3d9"); px(ctx, x + 1, y, 1 + open, 2, "#ffb3d9"); px(ctx, x, y, 1, 2, "#333");
    });
  },
  volcano(ctx, t) {
    bands(ctx, 0, H, ["#2a0e0c", "#3d1410", "#561c14", "#7a2a18", "#a33e1c", "#c85a22", "#e9852f"]);
    ridge(ctx, 120, 20, "#1a0a0a", 21, t * 3);
    // Le volcan, avec la lave qui pulse.
    ctx.fillStyle = "#2b1210";
    for (let k = 0; k < 70; k += 2) { const w = 18 + k * 1.1; ctx.fillRect(Math.round(150 - w / 2), 60 + k, Math.round(w), 2); }
    const glow = Math.sin(t * 3) > 0 ? "#ffb347" : "#ff7a2b";
    px(ctx, 142, 60, 16, 3, glow);
    for (let k = 0; k < 4; k++) px(ctx, 148 + Math.sin(t * 2 + k) * 3, 63 + k * 6, 3, 6, "#ff7a2b");
    // Braises qui montent.
    BITS.slice(0, 24).forEach(b => {
      const y = H - wrap(t * 16 * b.s + b.y, H + 10);
      px(ctx, wrap(b.x + Math.sin(t * 2 + b.p) * 4, W), y, 1, 1, y < 50 ? "#ff9b4a" : "#ffd36b");
    });
  },
  snow(ctx, t) {
    bands(ctx, 0, H, ["#9ec3e6", "#afcfec", "#c1dbf1", "#d3e6f5", "#e4f0fa"]);
    ridge(ctx, 85, 40, "#d6e4f0", 4, t * 1.5, 6);
    ridge(ctx, 105, 20, "#eef5fb", 9, t * 3, 6);
    px(ctx, 0, 120, W, 15, "#ffffff");
    BITS.forEach(b => px(ctx, wrap(b.x + Math.sin(t * 1.5 + b.p) * 5 + t * 3, W), wrap(b.y + t * 10 * b.s, H), b.s > 0.8 ? 2 : 1, b.s > 0.8 ? 2 : 1, "#ffffff"));
  },
  desert(ctx, t) {
    bands(ctx, 0, 80, ["#f7b267", "#f9c27a", "#fbd28e", "#fde0a6"]);
    px(ctx, 0, 80, W, 40, "#fde0a6");
    const pulse = Math.floor(t * 2) % 2;
    px(ctx, 40 - pulse, 18 - pulse, 18 + 2 * pulse, 18 + 2 * pulse, "#fff1b8");
    ridge(ctx, 92, 14, "#e2b36b", 31, t * 2);
    ridge(ctx, 112, 10, "#d39a4f", 37, t * 5);
    px(ctx, 0, 124, W, 11, "#c58a42");
    // Un cactus et une boule d'herbe qui roule.
    const cx = wrap(190 - t * 5, W + 30) - 15;
    px(ctx, cx, 96, 4, 20, "#3f7d3a"); px(ctx, cx - 4, 102, 4, 2, "#3f7d3a"); px(ctx, cx - 4, 98, 2, 6, "#3f7d3a"); px(ctx, cx + 4, 104, 4, 2, "#3f7d3a"); px(ctx, cx + 6, 99, 2, 7, "#3f7d3a");
    const tx = wrap(t * 30, W + 20) - 10, ty = 118 - Math.abs(Math.sin(t * 4)) * 6;
    px(ctx, tx, ty, 6, 6, "#a8763a"); px(ctx, tx + 1, ty + 1, 4, 4, "#c89650");
  },
  night(ctx, t) {
    bands(ctx, 0, H, ["#070b26", "#0b1033", "#121848", "#1b225c", "#262e70"]);
    BITS.forEach(b => { if (Math.sin(t * 2 * b.s + b.p * 7) > -0.5) px(ctx, b.x, b.y * 0.8, 1, 1, b.s > 1 ? "#ffffff" : "#b9c4ff"); });
    px(ctx, 186, 14, 14, 14, "#f7f1c6"); px(ctx, 184, 16, 18, 10, "#f7f1c6"); px(ctx, 190, 18, 3, 3, "#ddd6a6");
    // Étoile filante toutes les 6 secondes.
    const k = (t % 6) / 6;
    if (k < 0.25) { const x = 40 + k * 400, y = 10 + k * 120; for (let i = 0; i < 8; i++) px(ctx, x - i * 2, y - i, 2, 1, i < 2 ? "#ffffff" : "#9aa6ff"); }
    ridge(ctx, 118, 14, "#0a0d24", 41, t * 2);
    // Fenêtres allumées d'une petite ville.
    for (let x = 6; x < W; x += 22) px(ctx, x, 124, 2, 2, Math.sin(x + t) > -0.6 ? "#ffd36b" : "#0a0d24");
  },
  cave(ctx, t) {
    bands(ctx, 0, H, ["#1e1a17", "#2b2520", "#38302a", "#463b33", "#54473c"]);
    // Stalactites et stalagmites.
    const r = rng(47);
    for (let x = 0; x < W; x += 12) {
      const h = 6 + r() * 20, h2 = 4 + r() * 14;
      for (let k = 0; k < h; k += 2) px(ctx, x + k / 4, k, Math.max(1, 6 - k / 3), 2, "#14110f");
      for (let k = 0; k < h2; k += 2) px(ctx, x + 4 + k / 4, H - k - 2, Math.max(1, 6 - k / 3), 2, "#14110f");
    }
    // Cristaux qui brillent.
    [[30, 110, "#7ad7f0"], [90, 116, "#c58bff"], [170, 108, "#7ad7f0"], [215, 118, "#ff8fab"]].forEach(([x, y, c], i) => {
      const on = Math.sin(t * 2 + i) > 0;
      px(ctx, x, y, 3, 8, c); px(ctx, x + 3, y + 3, 2, 5, c);
      if (on) { px(ctx, x - 2, y - 2, 1, 1, "#ffffff"); px(ctx, x + 5, y + 1, 1, 1, "#ffffff"); }
    });
    // Gouttes qui tombent.
    BITS.slice(0, 6).forEach(b => px(ctx, 12 * Math.floor(b.x / 12) + 3, wrap(t * 40 * b.s + b.y, H + 40) - 20, 1, 3, "#8fc7e8"));
  },
  type(ctx, t, type) {
    const c = TYPE_COLORS[type] || "#9FA19F";
    bands(ctx, 0, H, ["#ffffff", "#f4f4f4", "#ececec", "#e2e2e2"]);
    ctx.globalAlpha = 0.5; bands(ctx, 0, H, [c + "22", c + "44", c + "66", c + "88", c + "aa"]); ctx.globalAlpha = 1;
    BITS.slice(0, 30).forEach(b => {
      const s = b.s > 0.9 ? 4 : 2;
      px(ctx, wrap(b.x + Math.sin(t + b.p) * 6, W), H - wrap(t * 8 * b.s + b.y, H + 10), s, s, c);
    });
  },
};

export function drawScene(ctx, kind, t, type) {
  const f = SCENES[kind];
  if (!f) return false;
  f(ctx, t, type);
  return true;
}

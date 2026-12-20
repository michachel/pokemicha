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

// ---------- Décors de régions (dessins originaux qui évoquent chaque région) ----------
export const REGIONS = {
  kanto: [1, "Kanto"], johto: [2, "Johto"], hoenn: [3, "Hoenn"], sinnoh: [4, "Sinnoh"], unova: [5, "Unys"],
  kalos: [6, "Kalos"], alola: [7, "Alola"], galar: [8, "Galar"], paldea: [9, "Paldea"],
};
export const regionOfGen = gen => Object.keys(REGIONS).find(k => REGIONS[k][0] === gen);

function house(ctx, x, base, roof, w = 14) {
  px(ctx, x, base - 9, w, 9, "#f4efe4");
  for (let k = 0; k < 4; k++) px(ctx, x - 2 + k, base - 13 + k, w + 4 - 2 * k, 1, roof);
  px(ctx, x - 2, base - 10, w + 4, 2, roof);
  px(ctx, x + 2, base - 7, 3, 3, "#7fb6e0");
  px(ctx, x + w - 5, base - 6, 3, 6, "#8a5a35");
}
function pine(ctx, x, base, h, c) {
  for (let k = 0; k < h; k += 2) { const w = Math.round((k / h) * h * 0.35); px(ctx, x - w, base - h + k, 2 * w + 2, 2, c); }
  px(ctx, x, base, 2, 3, "#4a3222");
}
function bush(ctx, x, base, r, c, c2) {
  px(ctx, x - r, base - r, 2 * r, r, c); px(ctx, x - r + 2, base - r - 3, 2 * r - 4, 3, c);
  if (c2) px(ctx, x - r + 2, base - r - 2, 3, 2, c2);
  px(ctx, x - 1, base, 2, 3, "#5a3a22");
}
function palm(ctx, x, base, h, t, c = "#2f9a4a") {
  for (let k = 0; k < h; k += 2) px(ctx, x + Math.round(Math.sin(k / 6) * 2), base - k, 2, 2, "#9a6b3a");
  const tx = x + Math.round(Math.sin(h / 6) * 2), ty = base - h, sw = Math.round(Math.sin(t * 2 + x) * 1);
  [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([d, low]) => {
    for (let k = 0; k < 8; k++) px(ctx, tx + d * k, ty + Math.floor(k * k / (low ? 10 : 18)) + sw * (k > 4 ? 1 : 0) + low, 2, 2, c);
  });
}
function waves(ctx, y0, y1, color, t, sp = 6) {
  for (let y = y0 + 2, row = 0; y < y1; y += 5, row++)
    for (let x = -16; x < W + 16; x += 18) px(ctx, wrap(x + row * 7 + t * sp * (row % 2 ? 1 : -1), W + 16) - 8, y, 5, 1, color);
}
function smoke(ctx, x, y, t, c = "#cfc8c0") {
  for (let i = 0; i < 4; i++) {
    const k = wrap(t * 0.6 + i * 0.25, 1);
    const s = 2 + Math.round(k * 5);
    px(ctx, x + Math.round(k * 14) - s / 2, y - Math.round(k * 28), s, s, c);
  }
}

Object.assign(SCENES, {
  kanto(ctx, t) {
    bands(ctx, 0, H, ["#69b4ea", "#7cc0ee", "#91ccf2", "#a8d8f5", "#c0e4f8"]);
    BITS.slice(0, 4).forEach((b, i) => cloud(ctx, wrap(b.x + t * (3 + i), W + 60) - 50, 6 + i * 11, i % 2 + 1));
    ridge(ctx, 72, 26, "#9bb8d6", 61, 0, 6);
    // Plateau au loin, avec son grand bâtiment.
    ctx.fillStyle = "#8aa6c4";
    for (let k = 0; k < 30; k += 2) { const w = 30 + k * 2.4; ctx.fillRect(Math.round(185 - w / 2), 46 + k, Math.round(w), 2); }
    px(ctx, 176, 36, 18, 10, "#e9e2cf"); px(ctx, 174, 33, 22, 3, "#c0504d"); px(ctx, 183, 39, 4, 7, "#7a5a3a");
    px(ctx, 0, 78, 50, 30, "#3d8fd0"); waves(ctx, 78, 100, "#bfe6fb", t, 4);
    ridge(ctx, 92, 10, "#7bc25a", 63, 0);
    // Petite ville avec un labo.
    px(ctx, 60, 101, 120, 3, "#d9c48a");
    house(ctx, 70, 101, "#d0473f"); house(ctx, 96, 101, "#3f6fd0"); house(ctx, 150, 101, "#d0473f");
    px(ctx, 118, 89, 24, 12, "#e8e8e8"); px(ctx, 116, 86, 28, 3, "#7f8c99"); px(ctx, 121, 92, 18, 3, "#7fb6e0"); px(ctx, 128, 96, 4, 5, "#8a5a35");
    smoke(ctx, 76, 88, t);
    px(ctx, 0, 104, W, 31, "#68b34c");
    for (let x = 4; x < W; x += 22) bush(ctx, x, 112, 5, "#3f8a3a", "#58a84a");
    for (let x = 0; x < W; x += 3) px(ctx, x + (Math.sin(t * 2 + x * 0.3) > 0 ? 1 : 0), 121, 1, 3, "#4f9a3c");
    BITS.slice(10, 26).forEach((b, i) => px(ctx, b.x, 124 + (b.y % 9), 2, 2, ["#ffe066", "#ff8fab", "#ffffff"][i % 3]));
  },
  johto(ctx, t) {
    bands(ctx, 0, H, ["#f3a35e", "#f5b26f", "#f7c183", "#f8cf98", "#f9dcae"]);
    px(ctx, 40, 20, 14, 14, "#fff1c4"); px(ctx, 38, 22, 18, 10, "#fff1c4");
    ridge(ctx, 80, 22, "#c98b6b", 71, t * 1, 6);
    // Deux tours à étages.
    const tower = (x, base, n, c, roof) => {
      for (let i = 0; i < n; i++) {
        const y = base - (i + 1) * 9, w = 22 - i * 3;
        px(ctx, x - w / 2 + 2, y + 3, w - 4, 6, c);
        px(ctx, x - w / 2 - 2, y + 1, w + 4, 2, roof); px(ctx, x - w / 2 - 3, y + 2, 2, 1, roof); px(ctx, x + w / 2 + 1, y + 2, 2, 1, roof);
      }
      px(ctx, x - 1, base - n * 9 - 6, 2, 6, "#e2b13c");
    };
    tower(178, 100, 7, "#8a3a2a", "#4a2a2a");
    tower(70, 100, 5, "#5a4a3a", "#2e2622");
    ridge(ctx, 100, 6, "#a8673e", 73, 0);
    // Arbres d'automne.
    for (let x = 6; x < W; x += 18) bush(ctx, x, 110, 6, ["#d8522e", "#e8892e", "#c43a2a"][(x / 18) % 3 | 0], "#f2b04a");
    px(ctx, 0, 112, W, 23, "#9c7a45");
    px(ctx, 0, 112, W, 2, "#b8935a");
    for (let x = 30; x < W; x += 60) { house(ctx, x, 124, "#3a3030", 16); }
    px(ctx, 0, 124, W, 11, "#7a6a3a");
    BITS.slice(0, 18).forEach((b, i) => px(ctx, wrap(b.x + Math.sin(t * 2 + b.p) * 8 + t * 6, W), wrap(b.y + t * 10 * b.s, H), 2, 1, ["#d8522e", "#e8892e", "#f2b04a"][i % 3]));
  },
  hoenn(ctx, t) {
    bands(ctx, 0, 60, ["#4fb0ea", "#66bdee", "#80caf2", "#9ad6f5"]);
    BITS.slice(0, 3).forEach((b, i) => cloud(ctx, wrap(b.x + t * 4, W + 60) - 50, 6 + i * 12, 1));
    // Volcan fumant.
    ctx.fillStyle = "#7a5a4a";
    for (let k = 0; k < 40; k += 2) { const w = 12 + k * 1.6; ctx.fillRect(Math.round(50 - w / 2), 24 + k, Math.round(w), 2); }
    px(ctx, 44, 24, 12, 2, "#c85a32"); smoke(ctx, 46, 22, t, "#e2dcd6");
    bands(ctx, 60, 112, ["#2fa3d8", "#2894cc", "#2185bf", "#1b76b0"]);
    waves(ctx, 62, 110, "#c6ecff", t);
    // Îles avec palmiers.
    [[130, 70, 30], [200, 82, 22]].forEach(([x, y, w]) => {
      px(ctx, x - w / 2, y, w, 4, "#e9d59a"); px(ctx, x - w / 2 + 4, y - 4, w - 8, 4, "#3f9a4a");
      palm(ctx, x - 4, y - 2, 14, t); palm(ctx, x + 6, y - 2, 11, t);
    });
    px(ctx, 0, 112, W, 23, "#efdca0");
    px(ctx, 0, 112, W, 2, "#e8f7ff");
    palm(ctx, 20, 124, 26, t); palm(ctx, 222, 126, 22, t);
    for (let x = 60; x < 200; x += 30) bush(ctx, x, 130, 4, "#4aa84f", "#ff6f91");
  },
  sinnoh(ctx, t) {
    bands(ctx, 0, H, ["#8fb4d8", "#a1c1df", "#b4cfe7", "#c7dcee", "#d9e8f4"]);
    // Grande montagne au centre, avec des colonnes au sommet.
    ctx.fillStyle = "#7d8fa8";
    for (let k = 0; k < 80; k += 2) { const w = 20 + k * 2.6; ctx.fillRect(Math.round(120 - w / 2), 22 + k, Math.round(w), 2); }
    ctx.fillStyle = "#f4f8fc";
    for (let k = 0; k < 24; k += 2) { const w = 20 + k * 2.6; ctx.fillRect(Math.round(120 - w / 2), 22 + k, Math.round(w), 2); }
    for (let i = 0; i < 4; i++) px(ctx, 110 + i * 6, 14, 2, 8, "#dfe6ee");
    px(ctx, 108, 13, 24, 2, "#dfe6ee");
    ridge(ctx, 90, 22, "#93a7be", 81, 0, 6);
    // Lac.
    px(ctx, 0, 96, W, 12, "#5a8fc0"); waves(ctx, 96, 106, "#bcd8f0", t, 3);
    for (let x = 4; x < W; x += 12) pine(ctx, x, 114, 16 + ((x * 7) % 9), "#2f5a46");
    px(ctx, 0, 114, W, 21, "#f2f6fa");
    for (let x = 10; x < W; x += 30) pine(ctx, x, 126, 22, "#24483a");
    px(ctx, 0, 127, W, 8, "#ffffff");
    BITS.forEach(b => px(ctx, wrap(b.x + Math.sin(t * 1.5 + b.p) * 5 + t * 3, W), wrap(b.y + t * 9 * b.s, H), b.s > 0.8 ? 2 : 1, b.s > 0.8 ? 2 : 1, "#ffffff"));
  },
  unova(ctx, t) {
    bands(ctx, 0, H, ["#3a3d78", "#5a4a8a", "#8a5a92", "#c46a7a", "#f09a6a", "#f7c07a"]);
    // Grande ville, fenêtres qui s'allument.
    const r = rng(91);
    for (let x = 0; x < W; x += 12) {
      const h = 30 + r() * 50, w = 8 + Math.round(r() * 4), base = 100;
      px(ctx, x, base - h, w, h, "#2a2a4a");
      for (let y = base - h + 3; y < base - 3; y += 5) for (let xx = x + 2; xx < x + w - 2; xx += 3)
        if (Math.sin(xx * 7 + y * 3 + Math.floor(t / 2)) > 0.1) px(ctx, xx, y, 1, 2, "#ffd36b");
    }
    px(ctx, 0, 100, W, 35, "#24305a"); waves(ctx, 102, 125, "#6a7ab0", t, 3);
    // Pont suspendu.
    px(ctx, 0, 108, W, 3, "#c84a3a");
    [60, 180].forEach(x => { px(ctx, x, 70, 4, 41, "#c84a3a"); px(ctx, x - 2, 70, 8, 2, "#c84a3a"); });
    for (let x = 0; x < W; x += 2) { const d = Math.min(Math.abs(x - 60), Math.abs(x - 180)); const y = 72 + Math.round(Math.min(d, 60) * 0.55); px(ctx, x, Math.min(y, 107), 1, 1, "#e07060"); }
    // Voitures qui passent sur le pont.
    for (let i = 0; i < 4; i++) px(ctx, wrap(t * 30 + i * 70, W + 10) - 5, 106, 4, 2, i % 2 ? "#ffe066" : "#ff6b6b");
    px(ctx, 0, 118, W, 17, "#2a2f4a"); px(ctx, 0, 118, W, 2, "#8a8fb0");
    for (let x = 0; x < W; x += 16) px(ctx, wrap(x - t * 4, W), 127, 8, 1, "#c8c8d8");
  },
  kalos(ctx, t) {
    bands(ctx, 0, H, ["#2a3e7a", "#3a5292", "#5068a8", "#7084bc", "#98a6cf"]);
    BITS.slice(0, 30).forEach(b => { if (b.y < 50 && Math.sin(t * 2 + b.p * 7) > 0) px(ctx, b.x, b.y, 1, 1, "#ffffff"); });
    // Château sur la colline.
    ridge(ctx, 92, 16, "#3a5a6a", 101, 0, 6);
    px(ctx, 20, 64, 30, 16, "#c8c0d8"); [20, 34, 46].forEach(x => { px(ctx, x, 56, 4, 10, "#c8c0d8"); px(ctx, x - 1, 54, 6, 2, "#5a4a7a"); });
    // Grande tour lumineuse en treillis.
    const glow = Math.sin(t * 2) > 0 ? "#ffe9a6" : "#ffd36b";
    for (let k = 0; k < 70; k += 2) {
      const w = Math.max(2, Math.round(30 - Math.sqrt(k) * 3.4));
      px(ctx, 150 - w / 2, 100 - k, 1, 2, glow); px(ctx, 150 + w / 2 - 1, 100 - k, 1, 2, glow);
      if (k % 8 === 0) px(ctx, 150 - w / 2, 100 - k, w, 1, glow);
    }
    px(ctx, 149, 24, 2, 8, "#ffffff");
    // Immeubles bas.
    const r = rng(17);
    for (let x = 60; x < W; x += 14) { if (Math.abs(x - 145) < 18) continue; const h = 12 + r() * 14; px(ctx, x, 104 - h, 12, h, "#e8dcc4"); px(ctx, x - 1, 104 - h - 2, 14, 2, "#4a5a7a"); for (let y = 104 - h + 3; y < 102; y += 4) { px(ctx, x + 2, y, 2, 2, "#ffd36b"); px(ctx, x + 7, y, 2, 2, "#ffd36b"); } }
    px(ctx, 0, 104, W, 31, "#5a6a4a");
    px(ctx, 0, 112, W, 23, "#b8ab8c");
    for (let x = 8; x < W; x += 26) { bush(ctx, x, 112, 5, "#2f5a3a", "#4a7a4a"); px(ctx, x + 12, 102, 1, 10, "#2a2a2a"); px(ctx, x + 11, 100, 3, 2, "#ffe9a6"); }
  },
  alola(ctx, t) {
    bands(ctx, 0, 58, ["#38b6f0", "#52c2f2", "#6ccdf4", "#88d8f6"]);
    const pulse = Math.floor(t * 2) % 2;
    px(ctx, 190 - pulse, 10 - pulse, 18 + 2 * pulse, 18 + 2 * pulse, "#fff3a0");
    BITS.slice(0, 3).forEach((b, i) => cloud(ctx, wrap(b.x + t * 5, W + 60) - 50, 8 + i * 13, 1));
    bands(ctx, 58, 108, ["#3cd0d6", "#2ec0d0", "#25aec8", "#1e9cc0"]);
    waves(ctx, 60, 106, "#d4fbff", t);
    // Îles volcaniques vertes.
    [[40, 58, 40, 16], [110, 60, 26, 10], [170, 58, 50, 20]].forEach(([x, y, w, h]) => {
      ctx.fillStyle = "#3a9a4a";
      for (let k = 0; k < h; k += 2) { const ww = w * (0.3 + (k / h) * 0.7); ctx.fillRect(Math.round(x - ww / 2), y - h + k, Math.round(ww), 2); }
    });
    px(ctx, 0, 108, W, 27, "#f5e6b8"); px(ctx, 0, 108, W, 2, "#ffffff");
    palm(ctx, 16, 128, 30, t); palm(ctx, 34, 128, 22, t); palm(ctx, 214, 128, 28, t);
    for (let x = 70; x < 200; x += 26) { px(ctx, x, 122, 3, 3, "#ff4f7a"); px(ctx, x + 1, 123, 1, 1, "#ffe066"); }
    px(ctx, 120, 124, 12, 4, "#ff9db5"); px(ctx, 122, 122, 8, 2, "#ff9db5");
  },
  galar(ctx, t) {
    bands(ctx, 0, H, ["#8fa6bf", "#a2b6cb", "#b5c5d6", "#c8d4e1"]);
    BITS.slice(0, 6).forEach((b, i) => cloud(ctx, wrap(b.x + t * 3, W + 60) - 50, 4 + i * 8, 2, "#e8edf2"));
    ridge(ctx, 80, 16, "#7fa06a", 111, 0, 6);
    // Stade et tour à horloge.
    px(ctx, 150, 62, 50, 16, "#d8d8e0"); px(ctx, 146, 66, 58, 3, "#3a4a7a"); px(ctx, 152, 60, 46, 2, "#c84a4a");
    for (let i = 0; i < 4; i++) px(ctx, 156 + i * 12, 54, 2, 8, "#888899"), px(ctx, 155 + i * 12, 52, 4, 2, Math.sin(t * 3 + i) > 0 ? "#ffffff" : "#ffe066");
    px(ctx, 60, 40, 10, 40, "#9a7a5a"); px(ctx, 58, 36, 14, 4, "#6a4a3a"); px(ctx, 62, 44, 6, 6, "#f4efe4"); px(ctx, 64, 46, 1, 3, "#333"); px(ctx, 64, 46, 3, 1, "#333");
    ridge(ctx, 96, 10, "#6a9a52", 113, 0);
    // Murets de pierre et moutons.
    for (let y = 100; y < 125; y += 9) for (let x = 0; x < W; x += 3) px(ctx, x, y + ((x / 3) % 2), 3, 1, "#a8a090");
    px(ctx, 0, 100, W, 35, "#5e9a48");
    for (let y = 104; y < 130; y += 10) for (let x = 0; x < W; x += 4) px(ctx, x, y + ((x / 4) % 2), 3, 1, "#b0a898");
    BITS.slice(20, 28).forEach(b => { const x = wrap(b.x + t * 2 * b.s, W); px(ctx, x, 108 + (b.y % 18), 6, 4, "#ffffff"); px(ctx, x + 5, 109 + (b.y % 18), 2, 2, "#5a4a3a"); });
    // Petite bruine.
    BITS.slice(30, 50).forEach(b => px(ctx, wrap(b.x - t * 6, W), wrap(b.y + t * 50, H), 1, 2, "#dfe6ee"));
  },
  paldea(ctx, t) {
    bands(ctx, 0, H, ["#5aa8e6", "#72b6ea", "#8cc4ee", "#a8d2f0", "#c6e0f0"]);
    BITS.slice(0, 4).forEach((b, i) => cloud(ctx, wrap(b.x + t * 3, W + 60) - 50, 6 + i * 10, 1));
    // Immense cratère au loin, voilé de brume.
    ridge(ctx, 70, 18, "#8f9fb2", 121, 0, 6);
    ctx.fillStyle = "#6d7f95";
    for (let k = 0; k < 30; k += 2) { const w = 110 + k * 3; ctx.fillRect(Math.round(130 - w / 2), 40 + k, Math.round(w), 2); }
    // Le creux du cratère, avec des nuages qui tournent dedans.
    ctx.fillStyle = "#3e4a66";
    for (let k = 0; k < 8; k += 2) { const w = 96 - Math.abs(k - 3) * 10; ctx.fillRect(Math.round(130 - w / 2), 40 + k, Math.round(w), 2); }
    for (let i = 0; i < 6; i++) px(ctx, 86 + wrap(i * 15 + t * 6, 84), 42 + (i % 3) * 2, 8, 2, "#c8d4e4");
    px(ctx, 60, 60, 140, 3, "#dfe8f0");
    // Ville aux toits orange sur la colline, avec une haute école.
    ridge(ctx, 92, 12, "#d8b07a", 123, 0);
    px(ctx, 112, 54, 16, 38, "#f2ecdc"); px(ctx, 110, 50, 20, 4, "#d86a3a"); px(ctx, 118, 44, 4, 6, "#d86a3a");
    for (let y = 58; y < 90; y += 6) { px(ctx, 115, y, 3, 3, "#7fb6e0"); px(ctx, 122, y, 3, 3, "#7fb6e0"); }
    for (let x = 70; x < 180; x += 16) if (Math.abs(x - 118) > 12) house(ctx, x, 102, "#e0743a", 12);
    // Moulins qui tournent.
    [[30, 96], [210, 98]].forEach(([x, y]) => {
      px(ctx, x, y - 18, 4, 18, "#f2ecdc"); px(ctx, x - 1, y - 20, 6, 2, "#a05a3a");
      const a = t * 2;
      for (let i = 0; i < 4; i++) { const ang = a + i * Math.PI / 2; for (let k = 2; k < 10; k += 1) px(ctx, x + 2 + Math.cos(ang) * k, y - 19 + Math.sin(ang) * k, 1, 1, "#ffffff"); }
    });
    px(ctx, 0, 104, W, 31, "#9cc25a");
    px(ctx, 0, 118, W, 17, "#86b04a");
    for (let x = 6; x < W; x += 20) bush(ctx, x, 120, 4, "#5a8a3a", "#f2d04a");
  },
});

import { useMemo } from "react";
import { sprite } from "../lib/data";
import { REGIONS } from "../lib/pixelScene";

// Quelques Pokémon animés (sprites pixel art) qui se baladent sur le décor de la page.
// Le type suit le décor : volcan → Feu, océan → Eau, etc.
export const SCENE_TYPES = {
  sky: ["flying"], ocean: ["water"], forest: ["bug", "grass"], meadow: ["grass", "normal", "fairy"],
  volcano: ["fire"], snow: ["ice"], desert: ["ground"], night: ["dark", "ghost"], cave: ["rock", "ground"],
};
const COUNT = 5;
// Décors où il y a de la mer : les nageurs y vont.
const SEA = new Set(["ocean", "hoenn", "alola"]);
// Sprites animés pixel art façon Noir et Blanc (aussi faits pour les générations suivantes).
const animated = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;

// Silhouettes (données PokeAPI) : poisson, serpent, tentacules → nagent ; ailes → volent.
const SWIMS = new Set([2, 3, 10]);
const WINGS = new Set([9, 13]);
const swims = p => SWIMS.has(p.shape) && p.types.includes("water");
const flies = p => p.types.includes("flying") || WINGS.has(p.shape);

function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const hash = str => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7);

// Où il se déplace : dans le ciel s'il vole, dans l'eau s'il nage, sinon au sol (sur la plage pour l'océan).
function lane(p, kind, r, i) {
  if (flies(p) || kind === "sky") return { mode: "fly", top: 6 + r() * 26 };
  if (kind === "night" && p.types.includes("ghost")) return { mode: "fly", top: 10 + r() * 40 };
  if (SEA.has(kind) && swims(p)) return { mode: "swim", top: 50 + r() * 22, jump: i % 2 === 0 };
  return { mode: "walk", bottom: kind === "ocean" ? 4 + r() * 5 : 2 + r() * 3 };
}

function choose(pool, favorites, kind, type) {
  // Décor de région : des Pokémon de cette génération, de tous les types.
  const region = REGIONS[kind]?.[0];
  const types = kind === "type" ? [type || "normal"] : SCENE_TYPES[kind];
  if (!types && !region) return [];
  // Hors de la mer, pas de poissons qui marchent.
  const fits = p => (region ? p.gen === region : p.types.some(t => types.includes(t))) && (SEA.has(kind) || !SWIMS.has(p.shape));
  const r = rng(hash(kind + (type || "")));
  const mine = favorites.filter(fits).slice(0, 3);
  const others = pool.filter(p => p.rank === 0 && !p.kind && fits(p) && !mine.includes(p));
  const take = (list, n, out) => {
    for (let k = 0; k < n && list.length; k++) {
      const p = list.splice(Math.floor(r() * list.length), 1)[0];
      if (!out.includes(p)) out.push(p);
    }
  };
  const picks = [...mine];
  if (SEA.has(kind)) {
    // Un peu de tout : des nageurs dans l'eau et des Pokémon sur la plage.
    const beach = p => !swims(p) && !flies(p);
    take(others.filter(swims), (kind === "ocean" ? 3 : 1) - picks.filter(swims).length, picks);
    take(others.filter(beach), (kind === "ocean" ? 2 : 3) - picks.filter(beach).length, picks);
  }
  take(others.filter(p => !picks.includes(p)), COUNT - picks.length, picks);
  return picks.slice(0, COUNT).map((p, i) => {
    const dur = 26 + r() * 22;
    return { p, ...lane(p, kind, r, i), dur, delay: -dur * ((i * 0.37 + r() * 0.08) % 1), right: i % 2 === 0 };
  });
}

// Taille ×2 sans lissage ; un nageur garde le bas du corps sous l'eau.
function sized(e) {
  const im = e.currentTarget, w = im.naturalWidth * 2, h = im.naturalHeight * 2;
  im.style.width = `${w}px`;
  const box = im.closest(".parade-mon");
  if (box?.classList.contains("swim")) {
    box.style.width = `${w}px`;
    box.style.height = `${Math.round(h * 0.7)}px`;
    box.style.setProperty("--jump", `-${Math.round(h * 0.9)}px`);
  }
}

export default function SceneParade({ kind, type, pool, favorites }) {
  const walkers = useMemo(() => (pool?.length ? choose(pool, favorites, kind, type) : []), [kind, type, pool, favorites]);
  return (
    <div className="parade" aria-hidden="true">
      {walkers.map(({ p, mode, top, bottom, jump, dur, delay, right }) => (
        <div key={p.id} className={`parade-mon ${mode}${right ? " to-right" : ""}${jump ? " jumper" : ""}`}
          style={{ ...(bottom != null ? { bottom: `${bottom}vh` } : { top: `${top}vh` }), animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
          <img src={animated(p.id)} alt="" onLoad={sized}
            onError={e => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = 1; e.currentTarget.src = sprite(p.id); } }} />
        </div>
      ))}
    </div>
  );
}

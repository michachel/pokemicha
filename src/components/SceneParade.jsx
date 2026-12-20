import { useMemo } from "react";
import { sprite } from "../lib/data";

// Quelques Pokémon animés (sprites pixel art) qui se baladent sur le décor de la page.
// Le type suit le décor : volcan → Feu, océan → Eau, etc.
export const SCENE_TYPES = {
  sky: ["flying"], ocean: ["water"], forest: ["bug", "grass"], meadow: ["grass", "normal", "fairy"],
  volcano: ["fire"], snow: ["ice"], desert: ["ground"], night: ["dark", "ghost"], cave: ["rock", "ground"],
};
const COUNT = 5;
const animated = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${id}.gif`;

function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const hash = str => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7);

// Où il se déplace : dans le ciel s'il vole, dans l'eau sur l'océan, sinon au sol.
function lane(p, kind, r) {
  if (p.types.includes("flying") || kind === "sky") return { mode: "fly", top: 6 + r() * 30 };
  if (kind === "ocean" && p.types.includes("water")) return { mode: "swim", top: 55 + r() * 30 };
  if (kind === "night" && p.types.includes("ghost")) return { mode: "fly", top: 10 + r() * 40 };
  return { mode: "walk", bottom: 1 + r() * 6 };
}

export default function SceneParade({ kind, type, pool, favorites }) {
  const walkers = useMemo(() => {
    if (!pool?.length) return [];
    const types = kind === "type" ? [type || "normal"] : SCENE_TYPES[kind];
    if (!types) return [];
    const fits = p => p.types.some(t => types.includes(t));
    const r = rng(hash(kind + (type || "")));
    // D'abord tes favoris de ce type, puis d'autres Pokémon de ce type tirés au hasard.
    const mine = favorites.filter(fits);
    const others = pool.filter(p => p.rank === 0 && !p.kind && fits(p) && !mine.includes(p));
    const picks = [...mine.slice(0, 3)];
    while (picks.length < COUNT && others.length) picks.push(others.splice(Math.floor(r() * others.length), 1)[0]);
    // Départs étalés sur le trajet pour qu'ils ne se suivent pas en paquet.
    return picks.map((p, i) => {
      const dur = 26 + r() * 22;
      return { p, ...lane(p, kind, r), dur, delay: -dur * ((i * 0.37 + r() * 0.08) % 1), right: i % 2 === 0 };
    });
  }, [kind, type, pool, favorites]);

  return (
    <div className="parade" aria-hidden="true">
      {walkers.map(({ p, mode, top, bottom, dur, delay, right }) => (
        <div key={p.id} className={`parade-mon ${mode}${right ? " to-right" : ""}`}
          style={{ ...(bottom != null ? { bottom: `${bottom}vh` } : { top: `${top}vh` }), animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
          <img src={animated(p.id)} alt=""
            onLoad={e => { const im = e.currentTarget; im.style.width = `${im.naturalWidth * 2}px`; }}
            onError={e => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = 1; e.currentTarget.src = sprite(p.id); } }} />
        </div>
      ))}
    </div>
  );
}

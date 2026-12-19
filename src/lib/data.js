// Chargement des données générées par scripts/build-data.mjs (dossier public/data).
import { useEffect, useState } from "react";

const BASE = import.meta.env.BASE_URL + "data/";
const cache = new Map();

function getJSON(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(BASE + name).then(r => {
      if (!r.ok) throw new Error(`Impossible de charger ${name} (${r.status})`);
      return r.json();
    }));
  }
  return cache.get(name);
}

export const STATUS = {
  ok: { label: "Obtenable en solo", short: "Solo" },
  trade: { label: "Évolution par échange", short: "Échange" },
  exclusive: { label: "Exclusif à l'autre version", short: "Exclusif" },
  unavailable: { label: "Non obtenable dans ce jeu", short: "Absent" },
};

// Une entrée Pokémon du jeu, sous une forme lisible.
function expand(p, moves, abilities) {
  return {
    id: p.id,
    species: p.s,
    name: p.n,
    types: p.t,
    status: p.st,
    why: p.w ?? null,
    dex: p.d,
    stats: p.b,
    bst: p.b.reduce((a, b) => a + b, 0),
    legendary: !!p.lg,
    mythical: !!p.my,
    mega: !!p.mg,
    final: !p.nf,
    chain: p.ch,
    abilities: (p.a || []).map(([id, hidden]) => ({ id, name: abilities[id] ?? `#${id}`, hidden: !!hidden })),
    how: p.h ? {
      locations: p.h.l || [],
      evolution: p.h.e || null,
      breeding: p.h.r || null,
      note: p.h.x || null,
    } : null,
    learnset: p.m.map(([id, method, level]) => ({ move: moves[id], method, level })).filter(m => m.move),
  };
}

export function useGames() {
  const [games, setGames] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { getJSON("games.json").then(setGames, e => setError(e.message)); }, []);
  return { games, error };
}

export function useGameData(gameId) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    if (!gameId) return;
    let alive = true;
    setState({ loading: true, data: null, error: null });
    Promise.all([getJSON(`game-${gameId}.json`), getJSON("moves.json"), getJSON("abilities.json")])
      .then(([game, movesRaw, abilities]) => {
        if (!alive) return;
        const moves = {};
        for (const [id, [name, type, power, accuracy, cls]] of Object.entries(movesRaw)) {
          moves[id] = { id: Number(id), name, type, power, accuracy, cls };
        }
        // Valeurs propres à l'époque du jeu (ex. Morsure était de type Normal en Gen 1).
        for (const [id, [type, power, accuracy]] of Object.entries(game.moves || {})) {
          if (!moves[id]) continue;
          moves[id] = { ...moves[id], ...(type ? { type } : {}), ...(power !== null ? { power } : {}), ...(accuracy !== null ? { accuracy } : {}) };
        }
        const pokemon = game.pokemon.map(p => expand(p, moves, abilities));
        const byId = new Map(pokemon.map(p => [p.id, p]));
        setState({ loading: false, data: { pokemon, byId, moves }, error: null });
      })
      .catch(e => alive && setState({ loading: false, data: null, error: e.message }));
    return () => { alive = false; };
  }, [gameId]);
  return state;
}

export const sprite = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
export const artwork = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

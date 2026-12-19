// Équipe : sauvegarde locale, lien de partage et choix automatique des attaques.
import { moveCategory } from "./types";

const KEY = id => `pokebuilder:team:${id}`;
export const EMPTY_TEAM = [null, null, null, null, null, null];

// Format compact stocké : [pokemonId, abilityId|null, [moveIds]]
export function serialize(team) {
  return team.map(m => (m ? [m.pokemon.id, m.ability ?? null, m.moves.map(x => x.id)] : null));
}

export function deserialize(raw, data) {
  if (!Array.isArray(raw)) return EMPTY_TEAM;
  const team = raw.slice(0, 6).map(e => {
    if (!e) return null;
    const pokemon = data.byId.get(e[0]);
    if (!pokemon) return null;
    const ability = pokemon.abilities.some(a => a.id === e[1]) ? e[1] : pokemon.abilities[0]?.id ?? null;
    const known = new Set(pokemon.learnset.map(l => l.move.id));
    const moves = (e[2] || []).filter(id => known.has(id)).map(id => data.moves[id]).slice(0, 4);
    return { pokemon, ability, moves };
  });
  while (team.length < 6) team.push(null);
  return team;
}

export function loadTeam(gameId, data) {
  try { return deserialize(JSON.parse(localStorage.getItem(KEY(gameId))), data); } catch { return EMPTY_TEAM; }
}
export function saveTeam(gameId, team) {
  try { localStorage.setItem(KEY(gameId), JSON.stringify(serialize(team))); } catch { /* stockage plein ou bloqué */ }
}

export function encodeShare(team) {
  return serialize(team).map(e => (e ? [e[0], e[1] ?? "", ...e[2]].join(".") : "")).join("_");
}
export function decodeShare(str) {
  return str.split("_").map(part => {
    if (!part) return null;
    const [id, ability, ...moves] = part.split(".").map(Number);
    return [id, ability || null, moves.filter(Boolean)];
  });
}

// Quatre attaques de départ : les plus puissantes apprises par niveau, en variant les types.
export function defaultMoves(pokemon, gen) {
  const seen = new Set();
  const candidates = pokemon.learnset
    .filter(l => l.method === "L" && l.move.power && moveCategory(l.move, gen) !== "status")
    .map(l => l.move)
    .filter(m => !seen.has(m.id) && seen.add(m.id))
    .map(m => ({ m, score: (m.power || 0) * (pokemon.types.includes(m.type) ? 1.5 : 1) * ((m.accuracy ?? 100) / 100) }))
    .sort((a, b) => b.score - a.score);
  const picked = [], types = new Set();
  for (const { m } of candidates) {
    if (picked.length === 4) break;
    if (!types.has(m.type)) { picked.push(m); types.add(m.type); }
  }
  for (const { m } of candidates) {
    if (picked.length === 4) break;
    if (!picked.includes(m)) picked.push(m);
  }
  return picked;
}

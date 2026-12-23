import { RULES } from "./rules";
// Chargement des données générées par scripts/build-data.mjs (dossier public/data).
import { useEffect, useState } from "react";

const BASE = (import.meta.env?.BASE_URL ?? "/") + "data/";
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
function expand(p, moves, abilities, gameId) {
  return {
    id: p.id,
    species: p.s,
    name: p.n,
    types: p.t,
    // « Mes règles » : évolutions par échange et exclusifs de l'autre version permis pour qui a deux consoles.
    status: (p.st === "trade" && RULES.solo.tradeEvolutions) || (p.st === "exclusive" && RULES.solo.otherVersion) ? "ok"
      // Fabuleux (Manaphy, Darkrai…) : distribution, Pass ou autre jeu, sauf ceux qu'on obtient dans le jeu même.
      : p.st === "ok" && p.my && !RULES.solo.events && !(RULES.inGameMythicals[gameId] || []).includes(p.s) ? "unavailable"
      : p.st,
    why: p.w ?? null,
    dex: p.d,
    stats: p.b,
    bst: p.b.reduce((a, b) => a + b, 0),
    legendary: !!p.lg,
    mythical: !!p.my,
    mega: !!p.mg,
    final: !p.nf,
    avail: p.av ?? null,
    badges: p.bd ?? null,
    catchLevel: p.cl ?? null,
    casino: !!p.cs,
    slowGrowth: !!p.sg,
    versionExclusive: !!p.vx,
    gen: p.g ?? null,
    newForm: !!p.nv,
    prevo: p.pf ?? null,
    chain: p.ch,
    abilities: (p.a || []).map(([id, hidden]) => ({ id, name: abilities[id] ?? `#${id}`, hidden: !!hidden && !RULES.hiddenAbilities })),
    how: p.h ? {
      locations: p.h.l || [],
      evolution: p.h.e || null,
      breeding: p.h.r || null,
      note: p.h.x || null,
    } : null,
    learnset: p.m.map(([id, method, level]) => ({ move: moves[id], method, level })).filter(m => m.move),
  };
}

// [min, max] de puissance ; typical = valeur utilisée pour les calculs (sinon l'attaque est ignorée).
// fixed = dégâts fixes, sans lien avec la puissance.
const VARIABLE_POWER = {
  216: { range: [1, 102], typical: 80, note: "Retour : selon l'amitié" },
  218: { range: [1, 102] },
  67: { range: [20, 120], typical: 60 },
  447: { range: [20, 120], typical: 60 },
  484: { range: [40, 120], typical: 60 },
  535: { range: [40, 120], typical: 60 },
  360: { range: [1, 150], typical: 60 },
  486: { range: [40, 150], typical: 60 },
  175: { range: [20, 200] },
  179: { range: [20, 200] },
  222: { range: [10, 150], typical: 70 },
  217: { range: [40, 120] },
  386: { range: [60, 200], typical: 60 },
  378: { range: [1, 120] },
  462: { range: [1, 120] },
  376: { range: [40, 200], typical: 40 },
  500: { range: [20, 860], typical: 20 },
  681: { range: [20, 860], typical: 20 },
  912: { range: [1, 100] },
  854: { range: [50, 300], typical: 50 },
  889: { range: [50, 350], typical: 50 },
  69: { fixed: "Niveau du lanceur" },
  101: { fixed: "Niveau du lanceur" },
  82: { fixed: "40 PV" },
  49: { fixed: "20 PV" },
  149: { fixed: "Aléatoire" },
  162: { fixed: "Moitié des PV" },
  283: { fixed: "PV ramenés aux siens" },
  68: { fixed: "Renvoie les dégâts" },
};

export function useGames() {
  const [games, setGames] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { getJSON("games.json").then(setGames, e => setError(e.message)); }, []);
  return { games, error };
}

// Attaques à plusieurs coups : nombre moyen de coups (2 à 5 coups : 3 en moyenne).
const MULTI_HIT = {
  24: 2, 155: 2, 41: 2, 458: 2, 530: 2, 544: 2, 751: 2,
  3: 3, 4: 3, 31: 3, 42: 3, 131: 3, 140: 3, 154: 3, 198: 3, 292: 3, 331: 3, 333: 3, 350: 3, 541: 3, 594: 3, 799: 3,
};

// Données d'un jeu prêtes à l'emploi (aussi utilisé par scripts/audit.mjs).
// Champion sans attaques connues : en Gen 1, le jeu leur donne les 4 dernières attaques apprises par niveau.
// (Rubis/Saphir : leurs vraies attaques sont choisies à la main et inconnues ici, on garde l'estimation prudente.)
const LEVEL_UP_BOSSES = new Set(RULES.levelUpBossMoves);
function defaultFoeMoves(p, level) {
  if (!p) return [];
  const learned = p.learnset.filter(l => l.method === "L" && (l.level || 1) <= level)
    .sort((a, b) => (a.level || 1) - (b.level || 1)).map(l => l.move);
  const seen = new Set();
  return learned.filter(m => !seen.has(m.id) && seen.add(m.id)).slice(-4);
}

export function prepareGame(game, movesRaw, abilities) {
  const moves = {};
  for (const [id, [name, type, power, accuracy, cls, , pp, flags]] of Object.entries(movesRaw)) {
    moves[id] = { id: Number(id), name, type, power, accuracy, cls, pp: pp ?? null, flags: flags || "" };
  }
  // Valeurs propres à l'époque du jeu (ex. Morsure était de type Normal en Gen 1).
  for (const [id, [type, power, accuracy]] of Object.entries(game.moves || {})) {
    if (!moves[id]) continue;
    moves[id] = { ...moves[id], ...(type ? { type } : {}), ...(power !== null ? { power } : {}), ...(accuracy !== null ? { accuracy } : {}) };
  }
  // Attaques à puissance variable : on garde la fourchette pour l'affichage et une valeur typique pour les calculs.
  for (const [id, v] of Object.entries(VARIABLE_POWER)) {
    if (moves[id]) moves[id] = { ...moves[id], range: v.range, fixed: v.fixed, power: v.typical ?? moves[id].power };
  }
  // Attaques à plusieurs coups : on compte la puissance totale moyenne (Double Pied : 2 × 30 = 60).
  for (const [id, hits] of Object.entries(MULTI_HIT)) {
    const m = moves[id];
    if (m?.power) moves[id] = { ...m, multi: `${hits === 3 ? "2 à 5" : hits} × ${m.power}`, power: Math.round(m.power * hits), hitPower: m.power, hits };
  }
  const pokemon = game.pokemon.map(p => expand(p, moves, abilities, game.id));
  const byId = new Map(pokemon.map(p => [p.id, p]));
  for (const p of pokemon) if (p.prevo) p.prevoRef = byId.get(p.prevo) || null;
  // Stade final en solo : aucune évolution obtenable sans échange (Kadabra, Insécateur…).
  const evolvesSolo = new Set(pokemon.filter(p => p.prevoRef && p.status === "ok" && !p.mega).map(p => p.prevo));
  for (const p of pokemon) p.soloFinal = p.final || !evolvesSolo.has(p.id);
  const bosses = (game.bosses || []).map(b => ({
    ...b,
    team: b.team.map(m => ({
      id: m.id, species: m.s, name: m.n, types: m.t, stats: m.b, level: m.lv,
      moves: m.m.length || !LEVEL_UP_BOSSES.has(game.id) ? m.m.map(id => moves[id]).filter(Boolean) : defaultFoeMoves(byId.get(m.id), m.lv),
    })),
  }));
  // Types sans vraie attaque dans ce jeu : aucune attaque de ce type de puissance 55 ou plus apprise par un Pokémon
  // du jeu (Gen 1 : Insecte avec Double-Dard 2 × 25, Spectre avec Léchouille, Dragon avec Draco-Rage à dégâts fixes).
  const maxPower = {};
  for (const p of pokemon) for (const l of p.learnset) {
    const m = l.move;
    if (m.power && m.cls !== 1) maxPower[m.type] = Math.max(maxPower[m.type] || 0, m.power);
  }
  const allTypes = new Set(pokemon.flatMap(p => p.types));
  const harmless = [...allTypes].filter(t => (maxPower[t] || 0) < RULES.harmlessMaxPower);
  return { pokemon, byId, moves, bosses, tm: game.tm || {}, tmBadges: game.tmb || null, harmless };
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
        setState({ loading: false, data: prepareGame(game, movesRaw, abilities), error: null });
      })
      .catch(e => alive && setState({ loading: false, data: null, error: e.message }));
    return () => { alive = false; };
  }, [gameId]);
  return state;
}

export const sprite = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
export const artwork = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

// Statistiques à afficher : en Gen 1, une seule stat « Spécial » (stockée en Atq. Spé. et Déf. Spé.).
const STAT_NAMES = ["PV", "Attaque", "Défense", "Atq. Spé.", "Déf. Spé.", "Vitesse"];
export function statRows(pokemon, gen) {
  const rows = pokemon.stats.map((value, i) => ({ i, label: STAT_NAMES[i], value }));
  if (gen !== 1) return rows;
  return rows.filter(r => r.i !== 4).map(r => (r.i === 3 ? { ...r, label: "Spécial" } : r));
}
export const statTotal = (pokemon, gen) => statRows(pokemon, gen).reduce((s, r) => s + r.value, 0);

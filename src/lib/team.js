// Équipe : sauvegarde locale, lien de partage et choix automatique des attaques.
import { accuracyFactor } from "./prefs";
import { moveCategory, effectiveness, typesOfGen, strikeForce } from "./types";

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

// ── Choix automatique des attaques ────────────────────────────────────────
// Attaques à éviter par défaut : chargement/recharge, auto-K.O., conditions spéciales.
export const AVOID = new Set([507, 553, 554, 800, 905, 63, 76, 416, 143, 130, 13, 307, 308, 338, 439, 459, 711, 794, 795, 153, 120, 138, 264,
  387, 485, 562, 252, 173, 796, 601, 669, 720, 744, 802, 248, 353]);
// Attaques de boost, de la meilleure à la moins bonne.
const BOOST_PHYSICAL = [14, 349, 504, 837, 489, 339, 882, 508, 468, 526, 336, 96, 159];
const BOOST_SPECIAL = [417, 483, 294, 347, 504, 74, 526];
// Attaques de statut utiles (sommeil, paralysie, soin…), pour la dernière place si rien de mieux.
const UTILITY = [147, 79, 86, 261, 105, 355, 135, 208, 235, 234, 236, 92, 73, 78];
// Façons d'apprendre retenues pour le build par défaut (pas les attaques par reproduction).
// Règle de Micha : seulement ce qu'on apprend en montant de niveau (avant la fin du jeu) ou par CT/CS ;
// pas les attaques par reproduction, par tuteur ou apprises tout à la fin.
export const LATE_LEVEL = 60;
export const usableLearn = l => (l.method === "M" && !gameCtx.casino.has(l.move.id)) || (l.method === "L" && (l.level || 1) <= LATE_LEVEL);

// CT qu'on n'obtient qu'au casino (jetons à gagner) : on les évite, ça prend trop de temps (Micha).
// Psyko en Or/Argent/Cristal est aussi donnée par M. Psy à Safrania : pas comptée ici.
const GEN1_CASINO = [82, 63, 164]; // Draco-Rage, Ultralaser, Clonage
const FRLG_CASINO = [58, 231, 85, 247, 53]; // Laser Glace, Queue de Fer, Tonnerre, Ball'Ombre, Lance-Flammes
const GSC_CASINO = [87, 59, 126, 104, 63]; // Fatal-Foudre, Blizzard, Déflagration, Reflet, Ultralaser
const HOENN_CASINO = [104, 94, 53, 85, 58]; // Reflet, Psyko, Lance-Flammes, Tonnerre, Laser Glace
const HGSS_CASINO = [164, 14, 156, 53, 58, 85]; // Clonage, Danse Lames, Repos, Lance-Flammes, Laser Glace, Tonnerre
const SINNOH_CASINO = [164, 203, 14, 104, 156, 237, 216, 218, 53, 85, 58, 94, 360, 416]; // … Gyroballe, Giga Impact
const CASINO_TMS = {
  red: GEN1_CASINO, blue: GEN1_CASINO, yellow: GEN1_CASINO,
  firered: FRLG_CASINO, leafgreen: FRLG_CASINO,
  gold: GSC_CASINO, silver: GSC_CASINO, crystal: GSC_CASINO,
  ruby: HOENN_CASINO, sapphire: HOENN_CASINO, emerald: HOENN_CASINO,
  heartgold: HGSS_CASINO, soulsilver: HGSS_CASINO,
  diamond: SINNOH_CASINO, pearl: SINNOH_CASINO, platinum: SINNOH_CASINO,
};

function uniqueMoves(pokemon) {
  const seen = new Map();
  for (const l of pokemon.learnset) {
    if (usableLearn(l) && !seen.has(l.move.id)) seen.set(l.move.id, l.move);
  }
  return [...seen.values()];
}

// Force de frappe de cette attaque pour ce Pokémon (coup neutre).
export function neutralDamage(move, pokemon, gen) {
  const cat = moveCategory(move, gen);
  if (cat === "status" || !move.power) return 0;
  const stat = pokemon.stats[cat === "physical" ? 1 : 3];
  const stab = pokemon.types.includes(move.type) ? 1.5 : 1;
  return strikeForce(move.power, stat, stab, 1);
}
// Attaques qui affaiblissent le lanceur : en solo, un Pokémon enchaîne les combats, donc on les compte moins.
// [coefficient, explication]
const STAT_DROP = "baisse ses propres statistiques";
const RECOIL = "il se blesse en frappant";
const TWO_TURNS = "attaque en deux tours (intouchable pendant le premier)";
export const DRAWBACK = {
  276: [0.6, "baisse son Attaque et sa Défense"], 370: [0.6, "baisse ses Défenses"],
  315: [0.6, "baisse fortement son Attaque Spéciale"], 434: [0.6, "baisse fortement son Attaque Spéciale"],
  437: [0.6, "baisse fortement son Attaque Spéciale"], 354: [0.6, "baisse fortement son Attaque Spéciale"],
  705: [0.6, "baisse fortement son Attaque Spéciale"], 617: [0.6, "baisse fortement son Attaque Spéciale"],
  557: [0.6, STAT_DROP], 874: [0.6, STAT_DROP], 890: [0.6, STAT_DROP], 620: [0.6, STAT_DROP], 691: [0.6, STAT_DROP],
  838: [0.6, STAT_DROP], 359: [0.6, "baisse sa Vitesse"], 665: [0.6, "baisse sa Vitesse"], 859: [0.6, "baisse fortement sa Vitesse"],
  38: [0.6, RECOIL], 413: [0.6, RECOIL], 394: [0.6, RECOIL], 452: [0.6, RECOIL], 344: [0.6, RECOIL], 834: [0.6, RECOIL],
  200: [0.6, "il s'emballe 2 ou 3 tours puis devient confus"], 37: [0.6, "il s'emballe 2 ou 3 tours puis devient confus"],
  80: [0.6, "il s'emballe 2 ou 3 tours puis devient confus"],
  284: [0.6, "moins forte dès qu'il a perdu des PV"], 323: [0.6, "moins forte dès qu'il a perdu des PV"],
  // Vol, Tunnel, Plongée, Rebond, Revenant, Hantise : deux tours, mais on ne peut pas être touché pendant le premier.
  19: [0.85, TWO_TURNS], 91: [0.85, TWO_TURNS], 291: [0.85, TWO_TURNS], 340: [0.85, TWO_TURNS],
  467: [0.85, TWO_TURNS], 566: [0.85, TWO_TURNS],
  419: [0.85, "frappe toujours en dernier"], 279: [0.85, "frappe toujours en dernier"],
  457: [0.6, RECOIL], 36: [0.6, RECOIL], 528: [0.6, RECOIL], 543: [0.6, RECOIL], 66: [0.6, RECOIL],
};
export const drawbackFactor = move => DRAWBACK[move.id]?.[0] ?? 1;

// Règle de Micha pour le solo : pas d'attaque à moins de 90 % de précision, sauf s'il n'y a rien d'autre.
const LOW_ACCURACY = 0.7;
export const lowAccuracyFactor = move => (move.accuracy ?? 100) < 90 ? LOW_ACCURACY : 1;
// Les attaques qui ne ratent jamais (Aéropique, Météores…) passent devant à puissance égale.
const sureHitFactor = move => move.power && move.accuracy == null ? 1.02 : 1;

// Attaques à éviter pour ce Pokémon. Lance-Soleil reste possible avec Sécheresse (Méga-Dracaufeu Y) : pas de chargement.
const DROUGHT = 70, SOLAR_BEAM = 76, SOLAR_BLADE = 669;
export function avoided(move, pokemon) {
  if ((move.id === SOLAR_BEAM || move.id === SOLAR_BLADE) && pokemon?.abilities?.some(a => a.id === DROUGHT && !a.hidden)) return false;
  return AVOID.has(move.id);
}
export const drawbackNote = move => DRAWBACK[move.id]?.[1] ?? null;

// CT / CS du jeu en cours. Jusqu'à la 4e génération, une CT ne sert qu'une fois : on préfère les attaques
// apprises en montant de niveau, et une CT déjà donnée à un autre membre de l'équipe n'est plus proposée.
let gameCtx = { tm: {}, singleUse: false, casino: new Set() };
export function setGameContext(tm, gen, tmBadges = null, bosses = null, gameId = null) {
  gameCtx = { tm: tm || {}, singleUse: gen <= 4, tmBadges, bosses, casino: new Set(CASINO_TMS[gameId] || []) };
}
export const gameBosses = () => gameCtx.bosses || null;
export const tmLabel = id => gameCtx.tm[id] ?? null;
// Cette CT ne s'obtient-elle qu'au casino dans ce jeu ?
export const casinoOnly = id => gameCtx.casino.has(id);
// Badges qu'il faut pour avoir cette CT/CS : un nombre, ou undefined si on ne sait pas pour ce jeu.
export const tmBadges = id => (gameCtx.tmBadges ? gameCtx.tmBadges[id] ?? 9 : undefined);
export const learnsByLevel = (move, pokemon) => pokemon.learnset.some(l => l.move.id === move.id && l.method === "L" && (l.level || 1) <= LATE_LEVEL);
// Cette attaque coûte-t-elle une CT à usage unique pour ce Pokémon ?
export function usesSingleTM(move, pokemon) {
  return gameCtx.singleUse && (gameCtx.tm[move.id] || "").startsWith("CT") && !learnsByLevel(move, pokemon);
}
// CT à usage unique déjà utilisées par les autres membres de l'équipe.
export function takenTMs(team, exceptSlot = -1) {
  const taken = new Set();
  team.forEach((m, i) => { if (m && i !== exceptSlot) for (const mv of m.moves) if (usesSingleTM(mv, m.pokemon)) taken.add(mv.id); });
  return taken;
}

// Valeur offensive d'une attaque : force de frappe × précision, moins si elle affaiblit le lanceur.
// Gen 1 : le taux de coup critique dépend de la Vitesse de base (Vitesse ÷ 512), ×8 pour Poing-Karaté, Tranch'Herbe,
// Pince-Masse et Tranche ; un critique fait à peu près double dégâts. Dégâts moyens = × (1 + taux).
const HIGH_CRIT_GEN1 = new Set([2, 75, 152, 163]);
export function critFactor(move, baseSpeed, gen) {
  if (gen !== 1 || !move.power) return 1;
  const rate = Math.min(255, Math.floor(baseSpeed / 2) * (HIGH_CRIT_GEN1.has(move.id) ? 8 : 1)) / 256;
  return 1 + rate;
}

export function moveValue(move, pokemon, gen) {
  if (!move.power || move.power <= 20) return 0;
  return neutralDamage(move, pokemon, gen) * accuracyFactor(move) * lowAccuracyFactor(move) * sureHitFactor(move) * drawbackFactor(move) * sideFactor(move, pokemon, gen) * (usesSingleTM(move, pokemon) ? 0.9 : 1);
}
// Un Pokémon nettement plus fort d'un côté (Aligatueur : 105 en Attaque, 79 en Attaque Spéciale) garde plutôt
// des attaques de ce côté : ses boosts (Danse Lames…) ne servent qu'à elles.
export function sideFactor(move, pokemon, gen) {
  const cat = moveCategory(move, gen);
  if (cat === "status") return 1;
  const [, atk, , spa] = pokemon.stats;
  const mine = cat === "physical" ? atk : spa, other = cat === "physical" ? spa : atk;
  return mine < other * 0.85 ? 0.7 : 1;
}

const hitsHard = (moveType, gen) => typesOfGen(gen).filter(t => effectiveness(moveType, [t], gen) >= 2);

// Dégâts « attendus » d'une attaque contre un type : force de frappe × efficacité × précision.
function expected(move, pokemon, def, gen) {
  const v = moveValue(move, pokemon, gen);
  return v ? v * effectiveness(move.type, [def], gen) : 0;
}
// Valeur d'un jeu d'attaques : pour chaque type adverse, la meilleure attaque du jeu ; on additionne.
// Les types qui menacent le Pokémon (ses faiblesses) comptent double : pouvoir frapper fort ce qui le contre
// (Crocs Givre pour Aligatueur face aux Plante) vaut plus que toucher un type qui ne lui fait pas peur.
const THREAT_WEIGHT = 2;
export function setValue(moves, pokemon, gen) {
  return typesOfGen(gen).reduce((sum, def) => {
    const weight = effectiveness(def, pokemon.types, gen) >= 2 ? THREAT_WEIGHT : 1;
    return sum + weight * Math.max(0, ...moves.map(m => expected(m, pokemon, def, gen)));
  }, 0);
}
// Attaques offensives qui ne sont la meilleure option contre aucun type (on pourrait les retirer sans rien perdre).
export function uselessMoves(moves, pokemon, gen) {
  const damaging = moves.filter(m => moveValue(m, pokemon, gen) > 0);
  const total = setValue(damaging, pokemon, gen);
  return damaging.filter(m => total - setValue(damaging.filter(x => x !== m), pokemon, gen) < total * 0.01);
}

// Build : une attaque par type du Pokémon, puis les attaques qui apportent le plus sur l'ensemble des types
// (précision comprise), puis un boost ; une attaque qui n'apporte presque rien n'est pas retenue.
export function defaultMoves(pokemon, gen, taken = new Set()) {
  const pool = uniqueMoves(pokemon).filter(m => !avoided(m, pokemon) && !(taken.has(m.id) && usesSingleTM(m, pokemon)));
  const damaging = pool.filter(m => moveValue(m, pokemon, gen) > 0)
    .sort((a, b) => moveValue(b, pokemon, gen) - moveValue(a, pokemon, gen));
  const picked = [];
  // 1. Attaques du même type que le Pokémon.
  for (const t of pokemon.types) {
    const best = damaging.find(m => m.type === t && !picked.includes(m));
    if (best) picked.push(best);
  }
  // Ajoute l'attaque qui fait le plus progresser la valeur du jeu, si le gain dépasse `minGain` (en part de la valeur).
  const addBest = minGain => {
    const base = setValue(picked, pokemon, gen);
    let best = null, bestValue = base;
    for (const m of damaging) {
      if (picked.includes(m)) continue;
      const v = setValue([...picked, m], pokemon, gen);
      if (v > bestValue) { best = m; bestValue = v; }
    }
    if (!best || bestValue - base < Math.max(base, 1) * minGain) return false;
    picked.push(best);
    return true;
  };
  // 2. Couverture : jusqu'à 3 attaques offensives.
  while (picked.length < 3 && addBest(0.05));
  // 3. Boost dans la catégorie de ses attaques (physique ou spéciale), s'il en apprend un.
  if (picked.length < 4) {
    const phys = picked.filter(m => moveCategory(m, gen) === "physical").length;
    // À égalité, on suit l'attaque la plus forte du jeu.
    const strongest = [...picked].sort((a, b) => moveValue(b, pokemon, gen) - moveValue(a, pokemon, gen))[0];
    const physical = phys * 2 > picked.length || (phys * 2 === picked.length && strongest && moveCategory(strongest, gen) === "physical");
    const ids = new Set(pool.map(m => m.id));
    const boostId = (physical ? BOOST_PHYSICAL : BOOST_SPECIAL).find(id => ids.has(id));
    if (boostId) picked.push(pool.find(m => m.id === boostId));
  }
  // 4. Dernière place : une attaque qui apporte vraiment quelque chose, sinon une attaque de statut utile.
  while (picked.length < 4 && addBest(0.03));
  for (const id of UTILITY) {
    if (picked.length >= 4) break;
    const util = pool.find(m => m.id === id);
    if (util && !picked.includes(util)) picked.push(util);
    if (picked.filter(m => UTILITY.includes(m.id)).length >= 2) break;
  }
  // S'il reste une place, on la laisse libre plutôt que d'y mettre une attaque qui ne sert à rien.
  return picked.slice(0, 4);
}

// Idées : pour chaque type que le jeu d'attaques ne touche pas fort, la meilleure attaque apprise qui le fait.
// Idées d'attaques : celles qui frappent nettement plus fort (au moins +30 %) des types que les attaques
// actuelles touchent mal. Casse-Brique contre Normal fait à peine plus que Cascade : ça ne compte pas ;
// Crocs Givre contre Plante fait plus du double : ça compte. Chaque idée doit apporter quelque chose de nouveau.
const IDEA_MIN_GAIN = 1.3;
export function coverageIdeas(pokemon, moves, gen, limit = 5) {
  const types = typesOfGen(gen);
  const damaging = moves.filter(m => moveValue(m, pokemon, gen) > 0);
  const force = (m, t) => neutralDamage(m, pokemon, gen) * effectiveness(m.type, [t], gen);
  const cur = new Map(types.map(t => [t, {
    force: Math.max(0, ...damaging.map(m => force(m, t))),
    value: Math.max(0, ...damaging.map(m => expected(m, pokemon, t, gen))),
  }]));
  // Une seule candidate par type d'attaque : la plus forte.
  const best = new Map();
  for (const m of uniqueMoves(pokemon)) {
    if (avoided(m, pokemon) || moves.some(x => x.id === m.id)) continue;
    const v = moveValue(m, pokemon, gen);
    if (v && (!best.has(m.type) || v > best.get(m.type).v)) best.set(m.type, { m, v });
  }
  const picked = [];
  while (picked.length < limit) {
    let top = null;
    for (const { m } of best.values()) {
      if (picked.some(p => p.move.id === m.id)) continue;
      const gains = [];
      let score = 0;
      for (const t of types) {
        const val = expected(m, pokemon, t, gen), c = cur.get(t);
        if (effectiveness(m.type, [t], gen) < 1 || val < c.value * IDEA_MIN_GAIN) continue;
        const weight = effectiveness(t, pokemon.types, gen) >= 2 ? THREAT_WEIGHT : 1;
        score += (val - c.value) * weight;
        gains.push({ type: t, from: Math.round(c.force), to: Math.round(force(m, t)) });
      }
      if (gains.length && (!top || score > top.score)) top = { move: m, gains: gains.sort((x, y) => y.to / Math.max(1, y.from) - x.to / Math.max(1, x.from)), score };
    }
    if (!top) break;
    picked.push(top);
    for (const g of top.gains) cur.set(g.type, { force: g.to, value: expected(top.move, pokemon, g.type, gen) });
  }
  return picked;
}

// Pour chaque type adverse, la meilleure efficacité parmi les attaques offensives choisies.
export function typeCoverage(moves, gen) {
  const damaging = moves.filter(m => m.power && moveCategory(m, gen) !== "status");
  return typesOfGen(gen).map(t => ({
    type: t,
    eff: damaging.length ? Math.max(...damaging.map(m => effectiveness(m.type, [t], gen))) : null,
  }));
}

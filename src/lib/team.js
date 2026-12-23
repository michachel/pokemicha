import { RULES } from "./rules";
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
export const AVOID = new Set(RULES.avoidMoves);
// Attaques de boost, de la meilleure à la moins bonne.
const BOOST_PHYSICAL = RULES.boostPhysical;
const BOOST_SPECIAL = RULES.boostSpecial;
// Attaques de statut utiles (sommeil, paralysie, soin…), pour la dernière place si rien de mieux.
const UTILITY = RULES.utilityMoves;
// Façons d'apprendre retenues pour le build par défaut (pas les attaques par reproduction).
// Règle de Micha : seulement ce qu'on apprend en montant de niveau (avant la fin du jeu) ou par CT/CS ;
// pas les attaques par reproduction, par tuteur ou apprises tout à la fin.
export const LATE_LEVEL = RULES.lateLevel;
export const usableLearn = l => (l.method === "M" && !gameCtx.casino.has(l.move.id)) || (l.method === "L" && (l.level || 1) <= LATE_LEVEL) ||
  (l.method === "E" && RULES.moveSources.egg) || (l.method === "T" && RULES.moveSources.tutor);

// CT qu'on n'obtient qu'au casino : on les évite, ça prend trop de temps (src/rules.json, casinoTms).
const CASINO_TMS = RULES.casinoTms;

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
  return strikeForce(move.power, stat, stab, 1) * abilityFactor(move, pokemon, gen);
}

// ── Talents qui renforcent les attaques (rules.json : abilityBoosts) ──
const ABILITY_BOOSTS = RULES.abilityBoosts?.on ? RULES.abilityBoosts.list : {};
function boostFor(a, move, pokemon, gen) {
  if (!a || gen < (a.from || 3) || !move.power) return 1;
  if (a.maxPower) return (move.hitPower ?? move.power) <= a.maxPower ? a.factor : 1;
  if (a.flag) return (move.flags || "").includes(a.flag) ? a.factor : 1;
  if (a.moves) return a.moves.includes(move.id) ? a.factor : 1;
  if (a.category) return moveCategory(move, gen) === a.category ? a.factor : 1;
  if (a.type) return move.type === a.type ? a.factor : 1;
  if (a.stab) return pokemon.types.includes(move.type) ? a.stab / 1.5 : 1;
  if (a.multiHit) return move.hits === 3 ? a.multiHit / 3 : 1;
  return 1;
}
// Talents possibles du Pokémon (jamais le talent caché) ; abilityId force un talent précis (mode expert).
const abilityIds = (pokemon, abilityId) => abilityId != null ? [abilityId]
  : (pokemon.abilities || []).filter(a => !a.hidden).map(a => a.id);
// Multiplicateur de puissance : le meilleur des talents possibles (on peut attraper celui qui l'a).
export function abilityFactor(move, pokemon, gen, abilityId = null) {
  return Math.max(1, ...abilityIds(pokemon, abilityId).map(id => boostFor(ABILITY_BOOSTS[id], move, pokemon, gen)));
}
// Œil Composé : précision × 1,3 (Cru-Ailes, Éboulement…).
export function abilityAccuracy(move, pokemon, gen, abilityId = null) {
  const boost = Math.max(1, ...abilityIds(pokemon, abilityId).map(id => {
    const a = ABILITY_BOOSTS[id];
    return a?.accuracy && gen >= (a.from || 3) ? a.accuracy : 1;
  }));
  if (boost === 1 || move.accuracy == null) return move;
  return { ...move, accuracy: Math.min(100, Math.round(move.accuracy * boost)) };
}
// Talent qui renforce les attaques de ce Pokémon (pour l'expliquer dans la fiche).
export function boostingAbility(pokemon, gen) {
  return (pokemon.abilities || []).filter(a => !a.hidden).find(a => {
    const b = ABILITY_BOOSTS[a.id];
    return b && gen >= (b.from || 3);
  }) || null;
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
export const lowAccuracyFactor = move => (move.accuracy ?? 100) < RULES.lowAccuracy ? LOW_ACCURACY : 1;
// Peu de PP (Déflagration : 5) : elle s'épuise vite en solo, on la compte un peu moins.
export const lowPP = move => move.pp != null && move.pp <= RULES.lowPP;
export const lowPPFactor = move => (lowPP(move) ? LOW_ACCURACY : 1);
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
export function setGameContext(tm, gen, tmBadges = null, bosses = null, gameId = null, harmless = []) {
  gameCtx = { tm: tm || {}, singleUse: gen <= 4, tmBadges, bosses, casino: new Set(CASINO_TMS[gameId] || []), shop: new Set(RULES.shopTms?.[gameId] || []), harmless: new Set(harmless || []), gameId };
}
// Attaque qu'on peut apprendre autant qu'on veut : CS, CT réutilisable (Gen 5+) ou CT achetable à volonté (Céladon en Gen 1).
export const infiniteTM = id => { const l = gameCtx.tm[id] || ""; return l.startsWith("CS") || (l.startsWith("CT") && (!gameCtx.singleUse || gameCtx.shop.has(id))); };
export const shopTM = id => gameCtx.shop.has(id);
export const currentGameId = () => gameCtx.gameId;
// Type sans vraie attaque dans ce jeu (Insecte en Gen 1) : une faiblesse à ce type ne compte pas.
export const harmlessType = t => gameCtx.harmless?.has(t) ?? false;
export const gameBosses = () => gameCtx.bosses || null;
export const tmLabel = id => gameCtx.tm[id] ?? null;
// Cette CT ne s'obtient-elle qu'au casino dans ce jeu ?
export const casinoOnly = id => gameCtx.casino.has(id);
// Badges qu'il faut pour avoir cette CT/CS : un nombre, ou undefined si on ne sait pas pour ce jeu.
export const tmBadges = id => (gameCtx.tmBadges ? gameCtx.tmBadges[id] ?? 9 : undefined);
export const learnsByLevel = (move, pokemon) => pokemon.learnset.some(l => l.move.id === move.id && l.method === "L" && (l.level || 1) <= LATE_LEVEL);
// Cette attaque coûte-t-elle une CT à usage unique pour ce Pokémon ?
export function usesSingleTM(move, pokemon) {
  return gameCtx.singleUse && (gameCtx.tm[move.id] || "").startsWith("CT") && !gameCtx.shop.has(move.id) && !learnsByLevel(move, pokemon);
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
const HIGH_CRIT_GEN1 = new Set(RULES.highCritGen1);
export function critFactor(move, baseSpeed, gen) {
  if (gen !== 1 || !move.power || !RULES.gen1Crit) return 1;
  const rate = Math.min(255, Math.floor(baseSpeed / 2) * (HIGH_CRIT_GEN1.has(move.id) ? 8 : 1)) / 256;
  return 1 + rate;
}

export function moveValue(move, pokemon, gen) {
  if (!move.power || move.power <= 20) return 0;
  const acc = abilityAccuracy(move, pokemon, gen);
  return neutralDamage(move, pokemon, gen) * accuracyFactor(acc) * lowAccuracyFactor(acc) * lowPPFactor(move) * sureHitFactor(move) * drawbackFactor(move) * sideFactor(move, pokemon, gen) * (usesSingleTM(move, pokemon) ? 0.9 : 1);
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
// On juge sur les dégâts réels (comme dans la couverture : précision et critiques Gen 1 comprises), pas sur les
// préférences du build (PP, côté physique/spécial…) : Blizzard de Léviator en Bleu frappe le plus fort les Plante
// et les Dragon, elle sert donc à quelque chose.
const realValue = (m, pokemon, gen) => (m.power > 20 ? neutralDamage(m, pokemon, gen) * accuracyFactor(m) * critFactor(m, pokemon.stats[5], gen) : 0);
const realSet = (moves, pokemon, gen) => typesOfGen(gen).reduce((sum, def) => {
  const weight = effectiveness(def, pokemon.types, gen) >= 2 ? THREAT_WEIGHT : 1;
  return sum + weight * Math.max(0, ...moves.map(m => realValue(m, pokemon, gen) * effectiveness(m.type, [def], gen)));
}, 0);
export function uselessMoves(moves, pokemon, gen) {
  // Deux attaques qui font la même chose (Laser Glace et Blizzard) : seule la plus faible est inutile.
  let left = moves.filter(m => realValue(m, pokemon, gen) > 0);
  const out = [];
  for (;;) {
    const total = realSet(left, pokemon, gen);
    const extra = left.filter(m => total - realSet(left.filter(x => x !== m), pokemon, gen) < total * 0.01);
    if (!extra.length) return out;
    // On garde celle que le build préfère (Laser Glace, plus de PP, plutôt que Blizzard).
    const worst = extra.sort((a, b) => moveValue(a, pokemon, gen) - moveValue(b, pokemon, gen))[0];
    out.push(worst);
    left = left.filter(x => x !== worst);
  }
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
  // Attaques de statut (Cage Éclair, Toxik…) : seulement si on les a activées dans « Mes règles » (Micha : pas par défaut).
  for (const id of RULES.statusMoves ? UTILITY : []) {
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

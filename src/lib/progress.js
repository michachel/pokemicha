// Progression : comment le Pokémon s'en sort au fil de l'aventure, champion par champion,
// avec la forme qu'il a à ce niveau-là et les attaques apprises en montant de niveau (sans CT).
import { RULES } from "./rules";
import { moveCategory, effectiveness } from "./types";
import { avoided, tmBadges, drawbackFactor, defaultMoves, casinoOnly, critFactor, abilityFactor, abilityAccuracy } from "./team";
import { waitBeforeEvolving } from "./rating";

// La famille, du premier stade au Pokémon lui-même (seulement les formes obtenables en solo).
function chainOf(pokemon) {
  const chain = [pokemon];
  let p = pokemon;
  // On remonte toute la famille : Nidorino sauvage existe, mais on peut aussi l'avoir en Nidoran dès le départ.
  while (p.prevoRef?.status === "ok") { p = p.prevoRef; chain.unshift(p); }
  return chain;
}

// Forme qu'on a au niveau `level` (la plus évoluée déjà disponible), ou null s'il n'est pas encore obtenable.
// Avec `badges` : il faut aussi pouvoir atteindre l'endroit où on l'attrape (Dodrio en Rouge : pas avant 4 badges).
export function formAt(pokemon, level, badges = null, gen = null) {
  let form = null;
  for (const stage of chainOf(pokemon)) {
    if (stage.avail == null || stage.avail > level) continue;
    if (badges != null && stage.badges != null && stage.badges > badges) continue;
    // Évolution par pierre : on attend que la pré-évolution ait appris sa bonne attaque (Pikachu → Tonnerre au niv. 26).
    if (gen != null && form && stage.prevoRef === form) {
      const wait = waitBeforeEvolving(stage, gen);
      if (wait && level < wait.level) continue;
    }
    form = stage;
  }
  return form;
}

// Attaques offensives apprises par niveau jusqu'à `level` par cette forme et ses pré-évolutions
// (une pré-évolution n'apprend que jusqu'au niveau où elle évolue).
export function movesAt(form, level, gen = null) {
  const out = new Map();
  let stage = form, cap = level;
  while (stage) {
    for (const l of stage.learnset) {
      if (l.method !== "L" || (l.level || 1) > cap || !l.move.power || avoided(l.move, stage)) continue;
      // Niveau 1 d'une forme évoluée : seulement avec le Maître des Capacités.
      if (l.level === 1 && stage.prevoRef && stage.how?.evolution) continue;
      if (!out.has(l.move.id)) out.set(l.move.id, l.move);
    }
    const prev = stage.prevoRef;
    if (!prev) break;
    // Évolution par pierre retardée (Pikachu garde Tonnerre appris au niv. 26 avant de devenir Raichu).
    const wait = gen != null ? waitBeforeEvolving(stage, gen) : null;
    cap = Math.min(cap, Math.max(stage.avail ?? cap, wait && wait.level <= level ? wait.level : 0));
    stage = prev;
  }
  return [...out.values()];
}

// Combat contre l'équipe d'un champion avec cette forme et ces attaques, au niveau de son meilleur Pokémon.
// Petit calcul de dégâts (formule des jeux, sans EV ni coups critiques) : pour chaque adversaire, combien de coups
// il faut pour le mettre KO, et combien il lui en faut ; le plus rapide frappe en premier.
const statAt = (base, level) => Math.floor((2 * base + 15) * level / 100) + 5;
const hpAt = (base, level) => Math.floor((2 * base + 15) * level / 100) + level + 10;
function damage(level, power, atk, def, mod) {
  return ((2 * level / 5 + 2) * power * atk / def / 50 + 2) * mod * 0.92;
}
function bestHit(moves, attacker, aLevel, defender, dLevel, gen) {
  let best = null;
  for (const m of moves) {
    const cat = moveCategory(m, gen);
    if (cat === "status" || !m.power) continue;
    const [ai, di] = cat === "physical" ? [1, 2] : [3, 4];
    const eff = effectiveness(m.type, defender.types, gen);
    const stab = attacker.types.includes(m.type) ? 1.5 : 1;
    // Talents (Technicien, Coloforce…) : seulement pour ton Pokémon, ceux des champions ne sont pas connus partout.
    const talent = attacker.abilities ? abilityFactor(m, attacker, gen) : 1;
    const acc = (attacker.abilities ? abilityAccuracy(m, attacker, gen) : m).accuracy ?? 100;
    const dmg = damage(aLevel, m.power, statAt(attacker.stats[ai], aLevel), statAt(defender.stats[di], dLevel), stab * eff * talent * Math.min(1, acc / 100) * critFactor(m, attacker.stats[5], gen));
    if (!best || dmg > best.dmg) best = { move: m, dmg };
  }
  return best;
}
// Adversaire sans attaques connues : une attaque de son type de puissance 70, du côté de sa meilleure stat d'attaque.
const fallbackMoves = foe => foe.types.map(t => ({ type: t, power: 70, accuracy: 100, cls: foe.stats[1] >= foe.stats[3] ? 2 : 3 }));

// On suppose le Pokémon 4 niveaux au-dessus du meilleur Pokémon du champion (on s'entraîne un peu avant).
const LEVEL_EDGE = RULES.bossLevelEdge;
function evaluate(form, moves, boss, gen, bossLevel) {
  const level = bossLevel + LEVEL_EDGE;
  const me = { types: form.types, stats: form.stats, abilities: form.abilities || [] };
  const myHp = hpAt(form.stats[0], level), mySpe = statAt(form.stats[5], level);
  let wins = 0, easyWins = 0, offense = 0, threatened = 0;
  const counts = new Map();
  for (const foe of boss.team) {
    const fl = foe.level || level;
    const mine = bestHit(moves, me, level, foe, fl, gen);
    const known = foe.moves.filter(x => x.power && moveCategory(x, gen) !== "status");
    const theirs = bestHit(known.length ? known : fallbackMoves(foe), foe, fl, me, level, gen);
    const myKO = mine ? Math.min(10, Math.ceil(hpAt(foe.stats[0], fl) / Math.max(1, mine.dmg))) : 10;
    const theirKO = theirs ? Math.min(10, Math.ceil(myHp / Math.max(1, theirs.dmg))) : 10;
    const faster = mySpe >= statAt(foe.stats[5], fl);
    // Un combat interminable n'est pas gagné (Raichu contre Onix : Plaquage en 7 coups, l'Électrik ne le touche pas).
    const won = myKO <= RULES.maxHitsToWin && (myKO < theirKO || (myKO === theirKO && faster));
    if (won) wins++;
    // « Facile » : il le met K.O. en 2 coups au plus (Micha : 4 coups, c'est beaucoup).
    if (won && myKO <= RULES.easyHits) easyWins++;
    if (theirKO <= 2) threatened++;
    offense += myKO <= 1 ? 3 : myKO === 2 ? 2 : myKO === 3 ? 1.2 : myKO <= 5 ? 0.6 : 0;
    if (mine) counts.set(mine.move, (counts.get(mine.move) || 0) + 1);
  }
  const n = boss.team.length;
  offense /= n;
  const winRate = wins / n;
  const bestMove = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  const danger = threatened * 2 >= n;
  const verdict = winRate >= 0.8 && easyWins / n >= 0.8 ? (danger ? "risky" : "strong")
    : winRate >= 0.5 ? (danger && winRate < 0.67 ? "risky" : "ok")
    : winRate >= 0.34 ? "risky" : "hard";
  return { offense: offense + winRate, danger, verdict, bestMove, winRate };
}

// Ce que donne un combat contre un champion au niveau de son Pokémon le plus fort ; et la CT qui changerait tout
// (Tunnel pour Nidoking contre Major Bob).
// `badges` : badges qu'on a avant ce combat (une CT n'est proposée que si on peut déjà l'avoir).
// `kit` : les CT/CS du build proposé (on les lui apprend dès qu'on les a).
export function bossCheck(pokemon, boss, gen, badges = null, kit = []) {
  const level = Math.max(...boss.team.map(f => f.level || 0));
  const form = formAt(pokemon, level, badges, gen);
  if (!form) return { boss, level, badges, form: null, verdict: "absent" };
  const natural = movesAt(form, level).filter(m => moveCategory(m, gen) !== "status");
  const kitNow = kit.filter(m => !natural.some(x => x.id === m.id) && canHaveTM(form, m, badges));
  const moves = [...natural, ...kitNow];
  const res = evaluate(form, moves, boss, gen, level);
  let tmHelp = null;
  if (res.verdict !== "strong") {
    const seen = new Set(moves.map(m => m.id));
    for (const l of form.learnset) {
      const m = l.move;
      if (l.method !== "M" || casinoOnly(m.id) || seen.has(m.id) || !m.power || moveCategory(m, gen) === "status" || avoided(m, form) || drawbackFactor(m) < 0.8) continue;
      seen.add(m.id);
      // Séisme en Rouge Feu : cadeau de Giovanni, donc pas contre Major Bob.
      const need = tmBadges(m.id);
      if (badges != null && need != null && need > badges) continue;
      const r = evaluate(form, [...moves, m], boss, gen, level);
      if (RANK[r.verdict] > RANK[res.verdict] && (!tmHelp || r.offense > tmHelp.offense)) tmHelp = { move: m, ...r, unsure: need === undefined };
    }
  }
  return { boss, level, badges, form, ...res, tmHelp };
}
const RANK = { hard: 0, risky: 1, ok: 1.5, strong: 2 };

// Cette forme peut-elle déjà avoir cette CT ? Jeux sans dates : à partir de la moitié de l'aventure.
function canHaveTM(form, move, badges) {
  if (!form.learnset.some(l => l.method === "M" && l.move.id === move.id)) return false;
  if (badges == null) return true;
  const need = tmBadges(move.id);
  return need === undefined ? badges >= 4 : need <= badges;
}

const SCORE = { strong: 3, ok: 2, risky: 1.5, hard: 0 };
export const VERDICT_FR = { strong: "Facile", ok: "Correct", risky: "Risqué", hard: "Difficile", absent: "Pas encore là" };

// Note par période : début (3 premiers champions), milieu (3 suivants), fin (le reste et la Ligue).
export function progression(pokemon, bosses, gen) {
  const seen = new Set();
  const list = bosses.filter(b => b.role !== "Après la Ligue" && !seen.has(b.role + b.name) && seen.add(b.role + b.name));
  if (!list.length) return null;
  // Badges avant chaque combat : un de plus après chaque champion d'arène, 8 pour la Ligue.
  let gymsDone = 0;
  // Les CT/CS du build proposé, apprises dès qu'on les a (pas une CT différente à chaque combat).
  const kit = defaultMoves(pokemon, gen).filter(m => !pokemon.learnset.some(l => l.move.id === m.id && l.method === "L"));
  const checks = list.map(b => {
    const badges = b.role === "Champion d'arène" ? gymsDone++ : Math.max(8, gymsDone);
    return bossCheck(pokemon, b, gen, badges, kit);
  });
  const gyms = checks.filter(c => c.boss.role === "Champion d'arène");
  const league = checks.filter(c => c.boss.role !== "Champion d'arène");
  const third = Math.max(1, Math.round(gyms.length / 8 * 3));
  const phases = [
    ["Début", gyms.slice(0, third)],
    ["Milieu", gyms.slice(third, third * 2)],
    ["Fin", [...gyms.slice(third * 2), ...league]],
  ].map(([label, items]) => {
    const present = items.filter(c => c.verdict !== "absent");
    if (!present.length) return { label, grade: null, items };
    // Absent à un combat de la période : ça compte comme une aide en moins.
    // Une CT qui règle le combat compte presque autant (un demi-point de moins : il faut l'avoir et la lui donner).
    const score = c => Math.max(SCORE[c.verdict] ?? 0.5, c.tmHelp ? SCORE[c.tmHelp.verdict] - (c.tmHelp.unsure ? 1.5 : 1) : 0);
    const avg = items.reduce((s, c) => s + score(c), 0) / items.length;
    const grade = avg >= 2.2 ? "A" : avg >= 1.5 ? "B" : avg >= 0.9 ? "C" : "D";
    return { label, grade, items };
  });
  // Moyenne des combats où il est là (pour la note globale).
  const present = checks.filter(c => c.verdict !== "absent");
  const mean = present.length ? present.reduce((s, c) => s + Math.max(SCORE[c.verdict], c.tmHelp ? SCORE[c.tmHelp.verdict] - (c.tmHelp.unsure ? 1.5 : 1) : 0), 0) / present.length : null;
  return { checks, phases, mean, present: present.length };
}

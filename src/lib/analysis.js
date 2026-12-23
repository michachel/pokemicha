import { RULES } from "./rules";
import { accuracyFactor } from "./prefs";
import { avoided, drawbackFactor, lowAccuracyFactor, lowPPFactor, usableLearn, critFactor, harmlessType, abilityFactor, abilityAccuracy } from "./team";
import { typesOfGen, defensiveMultiplier, effectiveness, moveCategory, strikeForce } from "./types";

// team : [{ pokemon, ability, moves }] (emplacements vides = null)

export function weaknessReport(team, gen) {
  const members = team.filter(Boolean);
  return typesOfGen(gen).map(type => {
    const mults = members.map(m => defensiveMultiplier(type, m.pokemon.types, gen, m.ability));
    // Type sans vraie attaque dans cette génération (Insecte en Gen 1) : ses faiblesses ne comptent pas.
    const harmless = harmlessType(type);
    const weak = harmless ? 0 : mults.filter(x => x > 1).length;
    const resist = harmless ? 0 : mults.filter(x => x < 1).length;
    const immune = harmless ? 0 : mults.filter(x => x === 0).length;
    return { type, mults, weak, resist, immune, net: weak - resist, harmless };
  });
}

// Attaques offensives d'un membre : celles choisies, sinon ses types (attaques du même type supposées).
function attackTypes(member) {
  const chosen = (member.moves || []).filter(m => m && m.cls !== 1 && (m.power ?? 0) > 0).map(m => m.type);
  return { types: chosen.length ? [...new Set(chosen)] : member.pokemon.types, guessed: !chosen.length };
}

export function coverageReport(team, gen) {
  const members = team.filter(Boolean).map(m => ({ member: m, ...attackTypes(m) }));
  return typesOfGen(gen).map(def => {
    const per = members.map(({ types }) => Math.max(0, ...types.map(t => effectiveness(t, [def], gen))));
    return { type: def, per, best: per.length ? Math.max(...per) : 0 };
  }).map(r => ({ ...r, guessed: members.map(m => m.guessed) }));
}

// Suggestions : Pokémon obtenables qui comblent les faiblesses de l'équipe.
export function suggest(team, pool, gen, { allowLegendary = false, limit = 8 } = {}) {
  const members = team.filter(Boolean);
  if (!members.length) return [];
  const weak = weaknessReport(team, gen).filter(r => r.net > 0 || r.weak >= 2);
  const cover = coverageReport(team, gen).filter(r => r.best < 2).map(r => r.type);
  const taken = new Set(members.map(m => m.pokemon.chain));
  const teamTypes = new Set(members.flatMap(m => m.pokemon.types));

  return pool
    .filter(p => p.status === "ok" && p.final && !p.mega && !taken.has(p.chain) && (allowLegendary || (!p.legendary && !p.mythical)))
    .map(p => {
      let score = 0;
      const fixes = [], hurts = [], counters = [];
      for (const r of weak) {
        const m = Math.min(...[null, ...p.abilities.filter(a => !a.hidden).map(a => a.id)]
          .map(a => defensiveMultiplier(r.type, p.types, gen, a)));
        const w = Math.max(r.net, 1);
        if (m < 1) { score += w * (m === 0 ? 1.5 : 1); fixes.push(r.type); }
        else if (m > 1) { score -= w; hurts.push(r.type); }
        // Il frappe fort ce qui menace l'équipe, sans y être faible (Feu contre Glace).
        if (m <= 1 && p.types.some(t => effectiveness(t, [r.type], gen) >= 2)) { score += w * RULES.suggestions.counterWeight; counters.push(r.type); }
      }
      const hits = cover.filter(def => p.types.some(t => effectiveness(t, [def], gen) >= 2));
      score += hits.length * 0.5;
      // Un 2e Pokémon du même type n'apporte pas grand-chose.
      score -= p.types.filter(t => teamTypes.has(t)).length * RULES.suggestions.sameTypePenalty;
      score += p.bst / 600;
      return { pokemon: p, score, fixes, hurts, hits, counters };
    })
    // S'il y a des faiblesses, il doit en régler au moins une (pas un Électrik qui ne sert à rien).
    .filter(s => (weak.length ? s.fixes.length || s.counters.length : s.hits.length))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Pokémon de départ : on ne peut en choisir qu'un par groupe.
export function starterConflicts(team, starterGroups) {
  const chains = team.filter(Boolean).map(m => m.pokemon.chain);
  const out = [];
  for (const group of starterGroups || []) {
    const inTeam = group.filter(s => chains.includes(s));
    if (inTeam.length > 1) out.push(inTeam);
  }
  return out;
}

// Meilleure attaque de chaque membre contre chaque type, parmi ses attaques choisies.
// Force de frappe (voir strikeForce), pondérée par la précision pour choisir.
const ADAPTABILITY = 91;
function hitOn(member, move, def, gen) {
  const cat = moveCategory(move, gen);
  if (cat === "status" || !move.power) return null;
  const eff = effectiveness(move.type, Array.isArray(def) ? def : [def], gen);
  const stab = member.pokemon.types.includes(move.type) ? 1.5 : 1;
  const stat = member.pokemon.stats[cat === "physical" ? 1 : 3];
  // Gen 1 : coups critiques selon la Vitesse (×8 pour Tranch'Herbe, Tranche…), comme dans les combats contre les champions.
  // Talent choisi (Technicien, Adaptabilité…) : il renforce l'attaque.
  const talent = abilityFactor(move, member.pokemon, gen, member.ability ?? null);
  const force = strikeForce(move.power, stat, stab, eff) * talent * critFactor(move, member.pokemon.stats[5], gen);
  const acc = abilityAccuracy(move, member.pokemon, gen, member.ability ?? null);
  return { move, eff, stab: stab * (talent > 1 && stab > 1 && member.ability === ADAPTABILITY ? 4 / 3 : 1), force, score: force * accuracyFactor(acc) * lowAccuracyFactor(acc) * lowPPFactor(move) * drawbackFactor(move), stat, cat };
}

export function damageReport(team, gen) {
  const members = team.filter(Boolean);
  return typesOfGen(gen).map(def => {
    const per = members.map(m => {
      // L'attaque qui fait le plus mal, sans regarder la précision ni les PP (Micha) ; si une attaque de son type
      // fait presque autant, on prend celle de son type.
      const hits = (m.moves || []).map(move => hitOn(m, move, def, gen)).filter(h => h && h.force > 0);
      if (!hits.length) return null;
      const top = hits.reduce((a, b) => (b.force > a.force ? b : a));
      const stab = hits.filter(h => h.stab > 1).reduce((a, b) => (!a || b.force > a.force ? b : a), null);
      return stab && stab.force >= top.force * RULES.coverageVerdict.stabTolerance ? stab : top;
    });
    let top = -1;
    per.forEach((b, i) => { if (b && (top === -1 || b.force > per[top].force)) top = i; });
    // Verdict (Micha) : au moins 2 membres super efficaces = validé ; si en plus l'un d'eux résiste à ce type,
    // sans souci ; sinon neutre (ou manque si personne).
    const se = members.filter((m, i) => per[i] && per[i].eff >= 2);
    const safe = se.some(m => defensiveMultiplier(def, m.pokemon.types, gen, m.ability) < 1);
    const verdict = se.length >= RULES.coverageVerdict.validMin ? (safe ? "safe" : "valid") : se.length ? "neutral" : "missing";
    return { type: def, per, top, verdict, se: se.length };
  });
}

// Les meilleures attaques que ce Pokémon peut apprendre dans le jeu contre un type donné.
const METHOD_FR = { L: "Niv.", M: "CT/CS", T: "Tuteur", E: "Œuf" };
export function bestMovesAgainst(member, def, gen, n = 5) {
  const byMove = new Map();
  for (const l of member.pokemon.learnset) {
    if (!usableLearn(l)) continue;
    const label = l.method === "L" ? `Niv. ${l.level || 1}` : METHOD_FR[l.method];
    if (!byMove.has(l.move.id)) byMove.set(l.move.id, { move: l.move, how: [] });
    byMove.get(l.move.id).how.push(label);
  }
  return [...byMove.values()]
    .map(({ move, how }) => ({ ...hitOn(member, move, def, gen), how, known: member.moves.some(m => m.id === move.id) }))
    .filter(h => h.move && h.force > 0 && !avoided(h.move, member.pokemon))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

// Attaques de boost : [catégorie boostée, nombre de niveaux]. Un niveau = ×1,5, deux niveaux = ×2.
const BOOSTS = {
  14: ["physical", 2], 349: ["physical", 1], 339: ["physical", 1], 468: ["physical", 1], 336: ["physical", 1],
  96: ["physical", 1], 159: ["physical", 1], 489: ["physical", 1], 837: ["physical", 1], 882: ["physical", 1],
  508: ["physical", 1], 417: ["special", 2], 347: ["special", 1], 483: ["special", 1], 294: ["special", 2],
  504: ["both", 2], 526: ["both", 1], 74: ["both", 1],
};
const STAGE = { 1: 1.5, 2: 2, 3: 2.5 };
// Le boost que ce membre peut utiliser pour cette catégorie d'attaque (le plus fort).
export function boostFor(member, cat, gen) {
  let best = null;
  for (const m of member.moves || []) {
    const b = BOOSTS[m.id];
    if (!b) continue;
    let [what, stages] = b;
    if (m.id === 74 && gen === 1) what = "special"; // Croissance en Gen 1 : Spécial seulement
    if (m.id === 294 && gen >= 5) stages = 3; // Lumi-Queue : +3 dès la Gen 5
    if (what !== cat && what !== "both") continue;
    if (!best || stages > best.stages) best = { move: m, stages, factor: STAGE[stages] };
  }
  return best;
}

// ── Grands combats ───────────────────────────────────────────────────────
// Pour un Pokémon adverse : la meilleure attaque de l'équipe contre lui, et les membres qu'il menace.
export function matchup(team, foe, gen) {
  let best = null;
  for (const [slot, m] of team.entries()) {
    if (!m) continue;
    for (const move of m.moves || []) {
      const h = hitOn(m, move, foe.types, gen);
      if (h && (!best || h.score > best.score)) best = { ...h, member: m, slot };
    }
  }
  const attacks = foe.moves.filter(x => x.cls !== 1 && x.power && moveCategory(x, gen) !== "status");
  const guessed = !attacks.length;
  const attackTypes = guessed ? foe.types.map(t => ({ type: t, name: null })) : attacks.map(a => ({ type: a.type, name: a.name }));
  const threats = [];
  for (const [slot, m] of team.entries()) {
    if (!m) continue;
    let worst = null;
    for (const a of attackTypes) {
      const mult = defensiveMultiplier(a.type, m.pokemon.types, gen, m.ability);
      if (!worst || mult > worst.mult) worst = { ...a, mult };
    }
    if (worst) threats.push({ member: m, slot, ...worst });
  }
  return { best, threats, guessed };
}

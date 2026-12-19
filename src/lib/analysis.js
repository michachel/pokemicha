import { typesOfGen, defensiveMultiplier, effectiveness, moveCategory } from "./types";

// team : [{ pokemon, ability, moves }] (emplacements vides = null)

export function weaknessReport(team, gen) {
  const members = team.filter(Boolean);
  return typesOfGen(gen).map(type => {
    const mults = members.map(m => defensiveMultiplier(type, m.pokemon.types, gen, m.ability));
    const weak = mults.filter(x => x > 1).length;
    const resist = mults.filter(x => x < 1).length;
    const immune = mults.filter(x => x === 0).length;
    return { type, mults, weak, resist, immune, net: weak - resist };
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
      const fixes = [], hurts = [];
      for (const r of weak) {
        const m = Math.min(...[null, ...p.abilities.filter(a => !a.hidden).map(a => a.id)]
          .map(a => defensiveMultiplier(r.type, p.types, gen, a)));
        const w = Math.max(r.net, 1);
        if (m < 1) { score += w * (m === 0 ? 1.5 : 1); fixes.push(r.type); }
        else if (m > 1) { score -= w; hurts.push(r.type); }
      }
      const hits = cover.filter(def => p.types.some(t => effectiveness(t, [def], gen) >= 2));
      score += hits.length * 0.5;
      score -= p.types.filter(t => teamTypes.has(t)).length * 0.75;
      score += p.bst / 600;
      return { pokemon: p, score, fixes, hurts, hits };
    })
    .filter(s => s.fixes.length || s.hits.length)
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
// Puissance effective = puissance × STAB (1,5, ou 2 avec Adaptabilité) × efficacité.
// Le choix tient aussi compte de la précision et de la statistique d'attaque utilisée (Attaque ou Atq. Spé.).
const ADAPTABILITY = 91;
export function damageReport(team, gen) {
  const members = team.filter(Boolean);
  return typesOfGen(gen).map(def => {
    const per = members.map(m => {
      let best = null;
      for (const move of m.moves || []) {
        const cat = moveCategory(move, gen);
        if (cat === "status" || !move.power) continue;
        const eff = effectiveness(move.type, [def], gen);
        const stab = m.pokemon.types.includes(move.type) ? (m.ability === ADAPTABILITY ? 2 : 1.5) : 1;
        const power = Math.round(move.power * stab * eff);
        const stat = m.pokemon.stats[cat === "physical" ? 1 : 3];
        const score = power * ((move.accuracy ?? 100) / 100) * stat;
        if (!best || score > best.score) best = { move, eff, stab: stab > 1, power, score, stat, cat };
      }
      return best;
    });
    let top = -1;
    per.forEach((b, i) => { if (b && (top === -1 || b.score > per[top].score)) top = i; });
    return { type: def, per, top };
  });
}

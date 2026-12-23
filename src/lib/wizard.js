import { RULES } from "./rules";
import { isNew } from "./prefs";
// Mode guidé : compose une équipe de 6 à partir de quelques réponses (starter, style, envies).
// S'appuie sur la note solo (rating.js), le parcours contre les champions (progress.js) et les attaques proposées (team.js).
import { soloRating, whenText, badgeText, naturalLearnset } from "./rating";
import { progression, VERDICT_FR, formAt, movesAt } from "./progress";
import { avoided, defaultMoves, takenTMs, setValue, moveValue, casinoOnly, tmLabel as tmName, tmBadges as tmNeed, usesSingleTM as singleTM, infiniteTM, shopTM } from "./team";
import { weaknessReport, coverageReport } from "./analysis";
import { defensiveMultiplier, TYPE_FR, effectiveness, typesOfGen } from "./types";

export const STYLES = {
  early: { label: "Fort dès le début", text: "Des Pokémon qu'on attrape tôt et qui gagnent les premiers combats." },
  hop: { label: "Hop ! Selon mon top", text: "Le site prend tes favoris de « Mon top » qui sont dans le jeu, puis complète l'équipe au mieux." },
  pick: { label: "Je choisis mon équipe", text: "Tu prends tes Pokémon un par un parmi les meilleurs choix, et le site complète les dernières places au mieux pour toute l'aventure." },
  random: { label: "Aléatoire", text: "Une équipe surprise, tirée au hasard parmi les bons choix. « Recomposer » en tire une autre." },
};

const GRADE_VALUE = { A: 4, B: 3, C: 2, D: 1 };
const PHASE_VALUE = { A: 4, B: 3, C: 2, D: 1 };

export const memberOf = (pokemon, gen, team = []) => ({
  pokemon,
  ability: (pokemon.abilities.find(a => !a.hidden) ?? pokemon.abilities[0])?.id ?? null,
  moves: defaultMoves(pokemon, gen, takenTMs(team)),
});

// Cadeaux reçus seulement après la Ligue (les données de capture ne le disent pas pour ces jeux) :
// starters de Johto et Terhal en Émeraude, Terhal en Rubis/Saphir, starters de Kanto en HeartGold/SoulSilver.
const POSTGAME = RULES.postgame;

// Pokémon qu'on peut proposer : obtenables en solo, stade final, une seule forme par famille.
// Les autres starters sont retirés (un seul starter en solo).
// genOnly : seulement les Pokémon de la génération du jeu (et les formes apparues dans ce jeu), idée de Micha.
export function candidates(data, game, { starterChains = [], allowLegendary, genOnly = false }) {
  const otherStarters = new Set((game.starters || []).flat().filter(c => !starterChains.includes(c)));
  const late = new Set(POSTGAME[game.id] || []);
  return data.pokemon.filter(p => p.status === "ok" && p.soloFinal && !p.mega && !otherStarters.has(p.chain) && !late.has(p.chain) &&
    (allowLegendary || (!p.legendary && !p.mythical)) && (!genOnly || isNew(game, p)));
}

// Valeur seule d'un Pokémon selon le style choisi.
function soloValue(p, rating, style, favorites) {
  if (!rating) return -10;
  let v = GRADE_VALUE[rating.grade] + rating.total / 20;
  // Poids mort pendant l'aventure (Micha : Scarhino, Kapoera en Argent) : on le propose en dernier recours.
  if (rating.playShare != null && rating.playShare < RULES.playable.badShare) v -= RULES.wizard.deadWeightPenalty;
  const phases = rating.prog?.phases || [];
  if (style === "early") {
    const early = phases[0]?.grade;
    v += early ? (PHASE_VALUE[early] - 2.5) * 0.8 : -1;
    const b = rating.badges ?? (rating.start != null ? Math.floor(rating.start / 7) : 4);
    v -= Math.max(0, b - 2) * 0.35;
  } else if (style === "balanced" || style === "pick" || style === "hop" || style === "random") {
    const graded = phases.filter(ph => ph.grade);
    if (graded.length) v += (graded.reduce((s, ph) => s + PHASE_VALUE[ph.grade], 0) / graded.length - 2.5) * 0.6;
  }
  // Un Pokémon qu'on n'a qu'après la Ligue n'aide pas pendant l'aventure ; tard dans le jeu, il aide peu.
  const b = rating.badges;
  if (b != null && b >= 9) v -= 4;
  else if (b != null && b >= 6) v -= style === "early" ? 1.5 : 0.8;
  else if (rating.start != null && rating.start >= 40) v -= 0.8;
  // « Mes chouchous d'abord » (favorites.first) : les favoris de « Mon top » passent avant, quel que soit le style.
  if (favorites.has(p.species) || favorites.has(p.id)) v += favorites.first ? 4 : 0.5;
  return v;
}

// Ce qu'un Pokémon apporte à l'équipe déjà en place : moins de types en double, moins de faiblesses communes,
// plus de types touchés super efficacement.
// Types du Pokémon pour lesquels il a vraiment une bonne attaque assez tôt (Micha : Scarhino en Argent n'a pas
// d'attaque Combat intéressante, et Mégacorne arrive au niveau 54) : par niveau avant wizard.stabByLevel, ou par CS.
function usefulTypes(p) {
  const W = RULES.wizard;
  return p.types.filter(t => naturalLearnset(p).some(l => l.move.type === t && l.move.power >= W.stabMinPower &&
      (l.level || 1) <= W.stabByLevel && !avoided(l.move, p)) ||
    p.learnset.some(l => l.method === "M" && l.move.type === t && l.move.power >= W.stabMinPower && /^CS/.test(tmName(l.move.id) || "")));
}
function synergy(member, team, gen) {
  if (!team.length) return 0;
  let s = 0;
  const types = new Set(team.flatMap(m => m.pokemon.types));
  s -= member.pokemon.types.filter(t => types.has(t)).length * 0.9;
  const weak = weaknessReport(team, gen);
  let protects = false;
  for (const r of weak) {
    const m = defensiveMultiplier(r.type, member.pokemon.types, gen, member.ability);
    if (r.weak >= 2 && m > 1) s -= 0.8 * (r.weak - 1);
    if (r.net > 0 && m < 1) { s += 0.5 * r.net; if (r.weak >= 2) protects = true; }
  }
  const before = coverageReport(team, gen).filter(r => r.best >= 2).length;
  const after = coverageReport([...team, member], gen).filter(r => r.best >= 2).length;
  s += (after - before) * 0.35;
  // Micha (Granbull en Argent) : un membre qui ne protège de rien et dont les types (ses attaques de son type) ne
  // touchent en super efficace aucun type que l'équipe ne touche pas déjà n'apporte rien à l'équipe.
  // Une CT de couverture (Ball'Ombre) ne suffit pas : n'importe qui peut l'apprendre.
  if (!protects && !newStabFor(member, team, gen)) s -= RULES.wizard.uselessMemberPenalty;
  return s;
}
function newStabFor(member, team, gen) {
  const hit = new Set(coverageReport(team, gen).filter(r => r.best >= 2).map(r => r.type));
  const mine = usefulTypes(member.pokemon);
  return typesOfGen(gen).some(t => !hit.has(t) && mine.some(a => effectiveness(a, [t], gen) >= 2));
}
// Apporte quelque chose : protège d'une faiblesse partagée ou ajoute un type touché en super efficace (vraie attaque).
function contributes(member, team, gen) {
  if (!team.length) return true;
  const protects = weaknessReport(team, gen).some(r => r.weak >= 2 && r.net > 0 &&
    defensiveMultiplier(r.type, member.pokemon.types, gen, member.ability) < 1);
  return protects || newStabFor(member, team, gen);
}

// Une raison courte et parlante pour chaque membre.
export function reasonFor(member, team, rating, { starter, wanted, favorites }, gen) {
  const p = member.pokemon;
  const out = [];
  if (starter) out.push("Ton starter");
  else if (wanted) out.push("Tu l'as demandé");
  else if (favorites.has(p.species) || favorites.has(p.id)) out.push("Un de tes chouchous");
  const others = team.filter(m => m && m.pokemon.id !== p.id);
  if (others.length) {
    // Micha (Voltali en Bleu avec Nidoking) : pas « protège contre Électrik » si un autre membre y résiste déjà.
    const weak = weaknessReport(others, gen).filter(r => r.weak >= 2 && r.resist === 0);
    const covers = weak.filter(r => defensiveMultiplier(r.type, p.types, gen, member.ability) < 1).map(r => TYPE_FR[r.type]);
    if (covers.length) out.push(`protège l'équipe contre ${covers.slice(0, 2).join(" et ")}`);
    // Types que le reste de l'équipe ne touche pas en super efficace et que ses vraies attaques touchent.
    const hit = new Set(coverageReport(others, gen).filter(r => r.best >= 2).map(r => r.type));
    const mine = usefulTypes(p);
    const adds = typesOfGen(gen).filter(t => !hit.has(t) && mine.some(a => effectiveness(a, [t], gen) >= 2)).map(t => TYPE_FR[t]);
    if (adds.length) out.push(`touche en super efficace ${adds.slice(0, 2).join(" et ")}${adds.length > 2 ? "…" : ""}`);
  }
  if (rating) {
    const when = whenText(rating);
    if (when) out.push(when === "dès le départ" ? "disponible dès le départ" : `disponible ${when}`);
    const best = rating.prog?.phases?.filter(ph => ph.grade === "A").map(ph => ph.label.toLowerCase());
    if (best?.length) out.push(`très fort en ${best.join(" et ")} d'aventure`);
  }
  // Sans données de capture ni de champions (Violet…), au moins sa note en solo.
  if (!out.length && rating) out.push(`note ${rating.grade} en solo`);
  const text = out.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

// Forme finale d'une famille parmi les Pokémon proposables (la plus forte s'il y en a plusieurs).
export const finalOf = (pool, chain) => pool.filter(p => p.chain === chain).sort((a, b) => b.bst - a.bst)[0] || null;

// Pokémon par Pokémon (Micha) : on part du starter et des Pokémon demandés, puis on propose quelques choix
// pour chaque place libre ; le joueur choisit, et on recalcule les choix suivants avec l'équipe déjà faite.
export function seedTeam(data, game, answers) {
  const { starterChains = [], mustHave = [] } = answers;
  const pool = candidates(data, game, answers);
  const team = [];
  const used = new Set();
  for (const chain of starterChains) {
    const starter = finalOf(pool, chain);
    if (starter && team.length < 6) { team.push(memberOf(starter, game.gen, team)); used.add(starter.chain); }
  }
  for (const id of mustHave) {
    const p = data.byId.get(id);
    if (p && !used.has(p.chain) && team.length < 6) { team.push(memberOf(p, game.gen, team)); used.add(p.chain); }
  }
  return team;
}
// excluded : familles écartées par le joueur (bouton « Pas lui »), qu'on ne propose plus.
export function nextChoices(data, game, answers, team, cache, n = RULES.wizard.choicesPerSlot, excluded = []) {
  const gen = game.gen;
  const pool = candidates(data, game, answers);
  const rate = p => { if (!cache.has(p.id)) cache.set(p.id, soloRating(p, gen)); return cache.get(p.id); };
  const used = new Set([...team.map(m => m.pokemon.chain), ...excluded]);
  return bestAdditions(pool, team, gen, answers.style, answers.favorites || new Set(), rate, used, n,
    answers.hm === "team" ? answers.hms || [] : []);
}
// Complète automatiquement les places restantes : le meilleur choix à chaque tour, ou en mode « Aléatoire »
// un tirage parmi les wizard.randomFrom meilleurs (Micha).
export function fillTeam(data, game, answers, team, cache, excluded = []) {
  const out = [...team];
  const random = answers.style === "random";
  while (out.length < 6) {
    const list = nextChoices(data, game, answers, out, cache, random ? RULES.wizard.randomFrom : 1, excluded);
    const best = list[random ? Math.floor(Math.random() * list.length) : 0];
    if (!best) break;
    out.push(memberOf(best.pokemon, game.gen, out));
  }
  return out;
}

// Compose l'équipe : starter, puis Pokémon demandés, puis le meilleur ajout à chaque tour.
export function buildTeam(data, game, answers, cache) {
  const { starterChains = [], style, mustHave = [], favorites = new Set() } = answers;
  const gen = game.gen;
  const pool = candidates(data, game, answers);
  const rate = p => { if (!cache.has(p.id)) cache.set(p.id, soloRating(p, gen)); return cache.get(p.id); };
  const team = [];
  const used = new Set();
  const add = p => { team.push(memberOf(p, gen, team)); used.add(p.chain); };

  // Le ou les starters (X et Y en donnent deux) : leur forme finale obtenable en solo.
  for (const chain of starterChains) {
    const starter = finalOf(pool, chain);
    if (starter && team.length < 6) add(starter);
  }
  for (const id of mustHave) {
    const p = data.byId.get(id);
    if (p && !used.has(p.chain) && team.length < 6) add(p);
  }
  const hms = answers.hm === "team" ? answers.hms || [] : [];
  while (team.length < 6) {
    const best = bestAdditions(pool, team, gen, style, favorites, rate, used, 1, hms)[0];
    if (!best) break;
    add(best.pokemon);
  }
  return finalizeTeam(team, gen, hms);
}

// CT à usage unique (Gen 1 à 4) : chaque CT disputée va au membre pour qui c'est une attaque de son type, sinon à
// celui qui en tire le plus (Tonnerre pour Raichu plutôt que pour Léviator), puis on refait les builds.
export function allocateTMs(team, gen) {
  const members = team.filter(Boolean);
  const wants = new Map(); // id de CT → meilleur demandeur
  for (const m of members) {
    for (const mv of defaultMoves(m.pokemon, gen)) {
      if (!singleTM(mv, m.pokemon)) continue;
      const score = (m.pokemon.types.includes(mv.type) ? 1e6 : 0) + moveValue(mv, m.pokemon, gen);
      const cur = wants.get(mv.id);
      if (!cur || score > cur.score) wants.set(mv.id, { m, score });
    }
  }
  const used = new Set();
  return team.map(m => {
    if (!m) return m;
    const taken = new Set([...used, ...[...wants].filter(([, w]) => w.m !== m).map(([id]) => id)]);
    const moves = defaultMoves(m.pokemon, gen, taken);
    for (const mv of moves) if (singleTM(mv, m.pokemon)) used.add(mv.id);
    return { ...m, moves };
  });
}

// Attaques trop fortes pour qu'aucun membre ne les ait : si personne ne les a, elles vont à celui
// qui y gagne le plus (en remplaçant son attaque la moins utile).
const MUST_GIVE = RULES.mustGive; // Laser Glace, Tonnerre
function giveMustHaves(team, gen) {
  const next = team.map(m => m && { ...m, moves: [...m.moves] });
  for (const id of MUST_GIVE) {
    if (casinoOnly(id)) continue; // seulement au casino (Rouge Feu…) : on ne l'impose pas
    if (next.some(m => m?.moves.some(mv => mv.id === id))) continue;
    let best = null;
    for (const m of next) {
      if (!m) continue;
      const l = m.pokemon.learnset.find(x => x.move.id === id && (x.method === "M" || (x.method === "L" && (x.level || 1) <= 60)));
      if (!l) continue;
      const before = setValue(m.moves, m.pokemon, gen);
      const tries = m.moves.length < 4 ? [[...m.moves, l.move]] : m.moves.map((_, k) => m.moves.map((y, j) => (j === k ? l.move : y)));
      for (const t of tries) {
        const gain = setValue(t, m.pokemon, gen) - before;
        if (!best || gain > best.gain) best = { m, t, gain };
      }
    }
    if (best && best.gain > 0) best.m.moves = best.t;
  }
  return next;
}

// Builds définitifs : CT à usage unique partagées au mieux, Laser Glace et Tonnerre donnés à quelqu'un,
// puis CS réparties si on l'a demandé.
export function finalizeTeam(team, gen, hms = []) {
  const next = giveMustHaves(allocateTMs(team, gen), gen);
  return hms.length ? assignHMs(next, hms, gen).team : next;
}

// Les meilleurs ajouts possibles à cette équipe (pour compléter, ou pour remplacer un membre).
export function bestAdditions(pool, team, gen, style, favorites, rate, used, n = 3, hms = []) {
  // CS réparties dans l'équipe : un Pokémon qui apprend une CS que personne n'a encore compte un peu plus.
  const uncovered = hms.filter(h => !team.some(m => learnsTM(m.pokemon, h.id)));
  const scored = pool
    .filter(p => !used.has(p.chain))
    .map(p => {
      const m = memberOf(p, gen, team);
      const hmBonus = uncovered.filter(h => learnsTM(p, h.id)).length * 0.4;
      return { pokemon: p, member: m, score: soloValue(p, rate(p), style, favorites) + synergy(m, team, gen) + hmBonus,
        good: RULES.wizard.minGrade.includes(rate(p)?.grade) && contributes(m, team, gen) };
    })
    .sort((a, b) => b.score - a.score);
  // Micha (Machopeur C en Bleu) : pas de Pokémon noté C ou D tant qu'un Pokémon noté A ou B apporte quelque chose.
  const good = scored.filter(x => x.good);
  return [...good, ...scored.filter(x => !x.good)].slice(0, n);
}

// Remplaçants pour la place `i` : les 3 meilleurs avec les 5 autres membres.
export function alternatives(data, game, answers, team, i, cache) {
  const gen = game.gen;
  const pool = candidates(data, game, answers);
  const rate = p => { if (!cache.has(p.id)) cache.set(p.id, soloRating(p, gen)); return cache.get(p.id); };
  const others = team.filter((m, k) => m && k !== i);
  const used = new Set(team.filter(Boolean).map(m => m.pokemon.chain));
  return bestAdditions(pool, others, gen, answers.style, answers.favorites || new Set(), rate, used, 3, answers.hm === "team" ? answers.hms || [] : []);
}

// Résumé du parcours : pour chaque champion, le meilleur verdict de l'équipe et qui s'en charge.
const RANK = { strong: 3, ok: 2, risky: 1, hard: 0, absent: -1 };
export function journey(team, bosses, gen) {
  const members = team.filter(Boolean);
  if (!bosses?.length || !members.length) return [];
  const progs = members.map(m => ({ m, prog: progression(m.pokemon, bosses, gen) }));
  const first = progs.find(x => x.prog)?.prog;
  if (!first) return [];
  return first.checks.map((c, k) => {
    // Combien de membres gagnent ce combat sans souci (déjà là à ce moment de l'aventure).
    let strong = 0, present = 0, best = null;
    for (const { m, prog } of progs) {
      const ck = prog?.checks[k];
      if (!ck) continue;
      if (ck.verdict !== "absent") present++;
      const v = Math.max(RANK[ck.verdict] ?? -1, ck.tmHelp ? RANK[ck.tmHelp.verdict] - 0.5 : -1);
      if (v >= 2.5) strong++;
      if (!best || v > best.v) best = { v, m, ck };
    }
    const v = best?.v ?? -1;
    // Facile : au moins 2 membres gagnent sans souci (ou tous ceux qu'on a déjà, au tout début de l'aventure).
    // Contre un champion à 2 Pokémon (Pierre, Ondine), un seul membre qui gagne sans souci suffit.
    const easy = strong >= Math.max(1, Math.min(RULES.easyMinWinners, present, Math.ceil(c.boss.team.length / 2)));
    const label = easy ? "Facile" : v >= 1.5 ? "Serré" : v >= 0 ? "Difficile" : VERDICT_FR.absent;
    const cls = easy ? "easy" : v >= 1.5 ? "close" : "hard";
    const tm = best?.ck?.tmHelp && RANK[best.ck.tmHelp.verdict] - 0.5 > RANK[best.ck.verdict] ? best.ck.tmHelp.move : null;
    return { boss: c.boss, level: c.level, label, cls, strong, hero: best?.m?.pokemon || null, heroForm: best?.ck?.form || null, tm };
  });
}

// ── Guide de l'équipe : comment avoir chaque Pokémon et chaque attaque du build ──

// La famille du premier stade obtenable en solo jusqu'au Pokémon.
export function familyOf(pokemon) {
  const chain = [pokemon];
  let p = pokemon;
  while (p.prevoRef?.status === "ok") { p = p.prevoRef; chain.unshift(p); }
  return chain;
}

// Pour chaque attaque du build : à quel niveau et sous quelle forme on l'apprend, ou quelle CT/CS il faut.
export function moveSources(member, gen) {
  const family = familyOf(member.pokemon);
  return member.moves.map(move => {
    let best = null;
    for (const stage of family) {
      for (const l of stage.learnset) {
        if (l.move.id !== move.id || l.method !== "L") continue;
        const lv = l.level || 1;
        // Niveau 1 d'une forme évoluée : en général appris en évoluant ou chez le Maître des Capacités.
        if (lv === 1 && stage !== family[0]) continue;
        if (!best || lv < best.level) best = { level: lv, stage };
      }
    }
    if (best) return { move, kind: "level", text: `Niveau ${best.level}${best.stage !== member.pokemon ? ` (dès ${best.stage.name})` : ""}` };
    const label = tmName(move.id);
    if (label && member.pokemon.learnset.some(l => l.move.id === move.id && l.method === "M")) {
      const need = tmNeed(move.id);
      const when = need === undefined ? null : need >= 9 ? "après la Ligue" : badgeText(need);
      const once = gen <= 4 && label.startsWith("CT") && singleTM(move, member.pokemon);
      const inf = infiniteTM(move.id) ? (shopTM(move.id) ? " ∞ (s'achète à volonté au Centre Commercial de Céladon)" : " ∞ (autant de fois qu'on veut)") : "";
      return { move, kind: "tm", text: `${label}${inf}${when ? `, ${when}` : ""}${once ? " (une seule utilisation)" : ""}` };
    }
    const evo = member.pokemon.learnset.find(l => l.move.id === move.id && l.method === "L");
    if (evo) return { move, kind: "level", text: "En évoluant" };
    return { move, kind: "other", text: "Par un professeur d'attaques (tuteur)" };
  });
}

// Étapes pour obtenir le Pokémon : où capturer le premier stade, puis les évolutions.
export function catchSteps(pokemon) {
  const family = familyOf(pokemon);
  const first = family.find(p => p.how?.locations?.length) || family[0];
  const steps = [];
  const where = first.how?.locations || [];
  steps.push({
    pokemon: first,
    text: where.length ? `${where.slice(0, 3).map(([place, method]) => `${place} (${method})`).join(", ")}${where.length > 3 ? "…" : ""}` : first.how?.note || "Lieu non renseigné",
    when: first.badges != null ? badgeText(first.badges) : first.catchLevel ? `vers le niveau ${first.catchLevel}` : null,
  });
  for (const stage of family.slice(family.indexOf(first) + 1)) {
    steps.push({ pokemon: stage, text: stage.how?.evolution || "Évolution", evolution: true });
  }
  return steps;
}

// ── CS à prévoir : celles qu'il faut pour finir l'aventure (Bulbapedia, page « HM »), plus Vol, indispensable en pratique ──
export const HM = { cut: 15, fly: 19, surf: 57, strength: 70, waterfall: 127, rockSmash: 249, whirlpool: 250, dive: 291, rockClimb: 431 };
const REQUIRED_HMS = RULES.requiredHms;
// Vol est une CS jusqu'à la 6e génération : on la compte partout où elle en est une (Micha : « il faut vraiment Vol »).
export const requiredHMs = (game, data) => {
  const ids = REQUIRED_HMS[game.id] || [];
  const all = ids.length && game.gen <= RULES.flyHmUntilGen ? [ids[0], HM.fly, ...ids.slice(1)] : ids;
  return all.map(id => data.moves[id]).filter(Boolean);
};
const learnsTM = (p, id) => familyOf(p).some(s => s.learnset.some(l => l.method === "M" && l.move.id === id)) || p.learnset.some(l => l.method === "M" && l.move.id === id);

// Répartit les CS dans l'équipe : chaque CS va au membre qui y perd le moins (une CS déjà dans son build ne coûte rien),
// en évitant de tout donner au même. Renvoie la nouvelle équipe et les CS que personne ne peut apprendre.
export function assignHMs(team, hms, gen) {
  const next = team.map(m => m && { ...m, moves: [...m.moves], hms: [] });
  const order = [...hms].sort((a, b) => next.filter(m => m && learnsTM(m.pokemon, a.id)).length - next.filter(m => m && learnsTM(m.pokemon, b.id)).length);
  const missing = [];
  for (const hm of order) {
    let best = null;
    for (const m of next) {
      if (!m || !learnsTM(m.pokemon, hm.id)) continue;
      let cost, moves;
      if (m.moves.some(x => x.id === hm.id)) { cost = 0; moves = m.moves; }
      else if (m.moves.length < 4) { cost = 0.1; moves = [...m.moves, hm]; }
      else {
        // On remplace l'attaque dont la perte compte le moins (jamais une autre CS déjà donnée).
        const before = setValue(m.moves, m.pokemon, gen);
        let pick = null;
        m.moves.forEach((x, k) => {
          if (m.hms.includes(x.id)) return;
          const trial = m.moves.map((y, j) => (j === k ? hm : y));
          const loss = (before - setValue(trial, m.pokemon, gen)) / Math.max(1, before);
          if (!pick || loss < pick.loss) pick = { loss, trial };
        });
        if (!pick) continue;
        cost = pick.loss + 0.05; moves = pick.trial;
      }
      cost += m.hms.length * 0.15;
      if (!best || cost < best.cost) best = { m, cost, moves };
    }
    if (!best) { missing.push(hm); continue; }
    best.m.moves = best.moves;
    best.m.hms.push(hm.id);
  }
  return { team: next, missing };
}

// Le meilleur « esclave à CS » : hors de l'équipe, il apprend le plus de CS obligatoires et s'attrape tôt.
export function hmSlave(data, game, team, hms) {
  const chains = new Set(team.filter(Boolean).map(m => m.pokemon.chain));
  // Ni un autre starter (un seul en solo), ni un cadeau d'après la Ligue.
  const off = new Set([...(game.starters || []).flat(), ...(POSTGAME[game.id] || [])]);
  const list = data.pokemon
    .filter(p => p.status === "ok" && !p.mega && !p.legendary && !p.mythical && !chains.has(p.chain) && !off.has(p.chain))
    .map(p => ({ p, can: hms.filter(h => p.learnset.some(l => l.method === "M" && l.move.id === h.id)) }))
    .filter(x => x.can.length)
    .sort((a, b) => b.can.length - a.can.length || (a.p.badges ?? 9) - (b.p.badges ?? 9) || (a.p.avail ?? 99) - (b.p.avail ?? 99));
  const best = list[0];
  return best ? { pokemon: best.p, can: best.can, missing: hms.filter(h => !best.can.includes(h)) } : null;
}

// ── L'équipe au fil de l'aventure : avant chaque champion, la forme de chacun et les attaques du build déjà prêtes ──
function moveReady(member, move, level, badges) {
  const family = familyOf(member.pokemon);
  for (const stage of family) {
    for (const l of stage.learnset) {
      if (l.move.id === move.id && l.method === "L" && (l.level || 1) <= level) return true;
    }
  }
  if (member.pokemon.learnset.some(l => l.move.id === move.id && l.method === "M") || family.some(s => s.learnset.some(l => l.move.id === move.id && l.method === "M"))) {
    const need = tmNeed(move.id);
    return need === undefined ? badges >= 4 : need <= badges;
  }
  return false;
}
export function timeline(team, bosses, gen) {
  const members = team.filter(Boolean);
  const seen = new Set();
  const list = (bosses || []).filter(b => b.role !== "Après la Ligue" && !seen.has(b.role + b.name) && seen.add(b.role + b.name));
  let gyms = 0;
  return list.map(b => {
    const badges = b.role === "Champion d'arène" ? gyms++ : Math.max(8, gyms);
    const level = Math.max(...b.team.map(f => f.level || 0));
    return {
      boss: b, level, badges,
      members: members.map(m => {
        const form = formAt(m.pokemon, level, badges, gen);
        const build = m.moves.map(mv => ({ move: mv, ready: !!form && moveReady(m, mv, level, badges) }));
        // Ce qu'il a vraiment à ce moment-là : les attaques du build déjà prêtes, complétées par ses meilleures attaques
        // apprises en montant de niveau (celles qu'il remplacera plus tard).
        const ready = build.filter(x => x.ready).map(x => x.move);
        const natural = form ? movesAt(form, level, gen).filter(x => !ready.some(r => r.id === x.id)).sort((a, b) => (b.power || 0) - (a.power || 0)) : [];
        const now = [...ready.map(move => ({ move, build: true })), ...natural.slice(0, Math.max(0, 4 - ready.length)).map(move => ({ move, build: false }))];
        return { member: m, form, build, now };
      }),
    };
  });
}

// Bilan des CS obligatoires pour une équipe quelconque (guide, mode expert) :
// qui l'a dans son build, qui pourrait l'apprendre, et un esclave à CS pour celles qui manquent.
export function hmPlan(data, game, team) {
  const hms = requiredHMs(game, data);
  if (!hms.length) return null;
  const members = team.filter(Boolean);
  const rows = hms.map(hm => ({
    hm,
    holders: members.filter(m => m.moves.some(mv => mv.id === hm.id)),
    learners: members.filter(m => learnsTM(m.pokemon, hm.id)),
  }));
  const uncovered = rows.filter(r => !r.holders.length).map(r => r.hm);
  const slave = uncovered.length ? hmSlave(data, game, members, uncovered) : null;
  return { hms, rows, uncovered, slave, hard: game.gen <= 4 };
}

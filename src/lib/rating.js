import { RULES } from "./rules";
// Note « solo » d'un Pokémon : est-ce un bon choix pour une partie sans échange ?
// Critères : disponibilité, attaque, vitesse, résistance, total des stats, faiblesses, attaques apprises sans CT.
import { moveCategory, typesOfGen, effectiveness, TYPE_FR } from "./types";
import { harmlessType, currentGameId, boostingAbility, abilityFactor, drawbackFactor, drawbackNote, lowAccuracyFactor, lowPP, lowPPFactor, defaultMoves, usableLearn, avoided, gameBosses, tmLabel, tmBadges } from "./team";
import { formAt, movesAt, progression } from "./progress";

// Attaques apprises par niveau, y compris celles apprises avant d'évoluer (pré-évolutions, jusqu'au niveau
// où on obtient ce Pokémon). `from` indique sous quelle forme elle s'apprend.
// Les attaques « niveau 1 » d'une forme évoluée ne s'apprennent qu'avec le Maître des Capacités (ex. Tonnerre de Raichu
// en Rouge Feu) : on ne les compte pas comme apprises naturellement.
export const reminderOnly = (l, form) => l.level === 1 && !!form.prevoRef && !!form.how?.evolution;

export function naturalLearnset(pokemon) {
  const out = pokemon.learnset.filter(l => l.method === "L" && !reminderOnly(l, pokemon)).map(l => ({ ...l, from: null }));
  const known = new Set(out.map(l => l.move.id));
  let prev = pokemon.prevoRef, cap = pokemon.avail ?? 100;
  while (prev) {
    for (const l of prev.learnset) {
      if (l.method !== "L" || (l.level || 1) > cap || known.has(l.move.id) || reminderOnly(l, prev)) continue;
      known.add(l.move.id);
      out.push({ ...l, from: prev.name });
    }
    cap = Math.min(cap, prev.avail ?? cap);
    prev = prev.prevoRef;
  }
  return out;
}

// Pour ne pas être bloqué, une attaque avec un défaut dépanne quand même : on la compte un peu moins seulement.
const softFlaw = m => Math.max(0.85, drawbackFactor(m) * lowAccuracyFactor(m) * lowPPFactor(m));

// Meilleure attaque de son type apprise par niveau (sans CT) avant le niveau `upTo`.
export function naturalStab(pokemon, gen, upTo = 50) {
  let best = null;
  for (const l of naturalLearnset(pokemon)) {
    if ((l.level || 1) > upTo) continue;
    const m = l.move;
    if (!m.power || moveCategory(m, gen) === "status" || !pokemon.types.includes(m.type)) continue;
    // On compare puissance × la bonne statistique (Hydro-Queue physique avant Hydrocanon spécial pour Léviator).
    const value = m.power * pokemon.stats[moveCategory(m, gen) === "physical" ? 1 : 3] * softFlaw(m);
    if (!best || value > best.value || (value === best.value && l.level < best.level)) best = { move: m, level: l.level || 1, from: l.from, value };
  }
  return best;
}

// Meilleure attaque offensive apprise sans CT avant le niveau `upTo` (puissance × 1,5 si de son type).
const SKIP = new Set([63, 76, 120, 153, 416, 307, 308, 338, 459, 13, 130, 143]); // recharge, chargement, auto-K.O.
export function bestNatural(pokemon, gen, upTo = 50) {
  let best = null;
  for (const l of naturalLearnset(pokemon)) {
    const m = l.move;
    if ((l.level || 1) > upTo || !m.power || SKIP.has(m.id) || moveCategory(m, gen) === "status") continue;
    const score = m.power * (pokemon.types.includes(m.type) ? 1.5 : 1) * Math.min(1, (m.accuracy ?? 100) / 100) * softFlaw(m);
    if (!best || score > best.score) best = { move: m, level: l.level || 1, score };
  }
  return best;
}

// Attaques offensives apprises par niveau, dans l'ordre.
export function levelUpAttacks(pokemon, gen) {
  const seen = new Set();
  return naturalLearnset(pokemon)
    .filter(l => l.move.power && moveCategory(l.move, gen) !== "status")
    .sort((a, b) => (a.level || 1) - (b.level || 1))
    .filter(l => !seen.has(l.move.id) && seen.add(l.move.id));
}

export function soloRating(pokemon, gen) {
  if (pokemon.status !== "ok") return null;
  const reasons = [];
  // Disponibilité : on regarde quand on obtient la famille (ex. Héricendre dès le départ),
  // puis on retire un peu si l'évolution finale arrive vraiment tard.
  let a;
  const av = pokemon.avail;
  // Forme la plus précoce de la famille (on prend la pré-évolution si on l'a plus tôt).
  const key = q => q.badges ?? q.avail ?? 999;
  // (seulement s'il s'obtient bien en la faisant évoluer : Steelix demande un échange, on ne regarde pas Onix).
  let first = pokemon, cur = pokemon;
  while (cur.how?.evolution && cur.prevoRef?.status === "ok") {
    cur = cur.prevoRef;
    if (key(cur) <= key(first)) first = cur;
  }
  const who = first !== pokemon ? ` (${first.name})` : "";
  const badges = first.badges;
  const start = first.avail ?? av;
  if (badges != null) {
    a = badges <= 1 ? 3 : badges <= 3 ? 2 : badges <= 6 ? 1 : 0;
    reasons.push([a >= 2 ? "+" : "-", `Obtenable ${badgeText(badges)}${who}`]);
  } else if (start == null) { a = 1.5; reasons.push(["?", "Moment d'obtention inconnu pour ce jeu"]); }
  else {
    a = start <= 15 ? 3 : start <= 25 ? 2 : start <= 40 ? 1 : 0;
    const label = start <= 15 ? "très tôt" : start <= 25 ? "assez tôt" : start <= 40 ? "en milieu d'aventure" : "tard";
    reasons.push([a >= 2 ? "+" : "-", `Obtenable ${label} : dès le niveau ${start} environ${who}`]);
  }
  // L'évolution finale qui arrive vraiment tard (niveau 55 pour Dracolosse) retire un peu.
  let lateRest = 0, lateCap = false;
  if (first !== pokemon && av != null && (badges != null || start != null)) {
    const wait = waitBeforeEvolving(pokemon, gen);
    const finalLevel = wait ? Math.max(av, wait.level) : av;
    const late = finalLevel > 50 ? 2 : finalLevel > 40 ? 1 : finalLevel > 30 && wait ? 0.5 : 0;
    // Le malus compte en entier, même s'il s'obtient tard (Draco après 3 badges, Dracolosse au niveau 55).
    lateRest = RULES.timeCosts.lateEvolution ? Math.max(0, late - a) : 0;
    if (RULES.timeCosts.lateEvolution) a = Math.max(0, a - late);
    // Forme finale au niveau 50 ou plus : on joue presque toute l'aventure avec la pré-évolution.
    if (finalLevel >= 50 && RULES.timeCosts.lateEvolution) lateCap = true;
    const evo = pokemon.how?.evolution;
    if (wait && wait.level > av) {
      reasons.push(["-", `Mieux vaut attendre le niveau ${wait.level} pour le faire évoluer : ${wait.from} apprend alors ${wait.move.name}, que ${pokemon.name} n'apprend pas tout seul`]);
    } else if (evo && !/Niv\./.test(evo)) {
      // Bonheur, pierre, objet… : pas de niveau fixe, on dit comment il évolue plutôt qu'un niveau trompeur.
      reasons.push([late ? "-" : "?", `Forme finale sans niveau fixe : ${evo}${/Bonheur/.test(evo) ? " (il faut le garder longtemps dans l'équipe)" : ""}`]);
    } else {
      reasons.push([late ? "-" : "+", `Atteint sa forme finale au niveau ${av}${late ? ", c'est tard" : ", sans problème"}`]);
    }
  }
  // CT données à coup sûr dans l'histoire, par génération (Gen 1 : Psyko par M. Psy, Tonnerre par Major Bob,
// Bulles d'O par Ondine, Méga-Sangsue par Erika).
const GIFT_TMS = RULES.giftTms;

// Statistiques : ce qui compte en solo, c'est frapper fort, frapper en premier et encaisser.
  const [hp, atk, def, spa, spd, spe] = pokemon.stats;
  // La stat qui compte est celle de ses attaques de son type : Léviator en Vert Feuille n'a que des attaques Eau,
  // spéciales avant la 4e génération, donc c'est son Attaque Spéciale (60) qui compte, pas son Attaque (125).
  let offCat = null, offBest = 0;
  for (const l of pokemon.learnset) {
    const m = l.move;
    if (!usableLearn(l) || !m.power || !pokemon.types.includes(m.type) || avoided(m, pokemon)) continue;
    const cat = moveCategory(m, gen);
    if (cat === "status") continue;
    const v = m.power * (cat === "physical" ? atk : spa) * abilityFactor(m, pokemon, gen);
    if (v > offBest) { offBest = v; offCat = cat; }
  }
  // Coloforce / Force Pure doublent l'Attaque : Azumarill frappe comme un Pokémon à 100 d'Attaque.
  const statBoost = cat => Math.max(1, ...pokemon.abilities.filter(a => !a.hidden).map(a => {
    const b = RULES.abilityBoosts?.on ? RULES.abilityBoosts.list[a.id] : null;
    return b?.category === cat && gen >= (b.from || 3) ? b.factor : 1;
  }));
  const off = offCat ? Math.round((offCat === "physical" ? atk : spa) * statBoost(offCat)) : Math.max(atk, spa);
  const offName = (offCat ? offCat === "physical" : atk >= spa) ? "Attaque" : gen === 1 ? "Spécial" : "Attaque Spéciale";
  const o = off >= 120 ? 4 : off >= 110 ? 3 : off >= 90 ? 2 : off >= 75 ? 1 : 0;
  reasons.push([o >= 2 ? "+" : "-", `${["Attaque faible", "Attaque moyenne", "Bonne attaque", "Très forte attaque", "Attaque énorme"][o]} (${off} en ${offName}${offCat ? ", celle de ses attaques de son type" : ""})`]);
  const v = spe >= 95 ? 2 : spe >= 70 ? 1 : spe >= 50 ? 0 : -1;
  reasons.push([v >= 1 ? "+" : "-", `${["Très lent", "Plutôt lent", "Vitesse correcte", "Rapide"][v + 1]} (Vitesse ${spe})${v < 1 ? " : il prendra souvent le premier coup" : ""}`]);
  const bulk = hp + def + spd;
  const r = bulk >= 280 ? 1 : 0;
  if (r) reasons.push(["+", `Encaisse bien (PV + Défenses = ${bulk})`]);
  const bst = pokemon.bst;
  // Le total compte peu : ce sont les stats utiles (attaque, vitesse, résistance) qui font la différence.
  const s = bst >= 520 ? 1 : bst >= 450 ? 0.5 : 0;
  reasons.push([s > 0 ? "+" : "-", `Statistiques ${["faibles", "correctes", "excellentes"][s * 2]} (total ${bst})`]);
  // Faiblesses (une double faiblesse ×4 compte pour deux).
  let weak = 0, quad = [];
  for (const t of typesOfGen(gen)) {
    if (harmlessType(t)) continue; // Insecte en Gen 1 : pas de vraie attaque
    const e = effectiveness(t, pokemon.types, gen);
    if (e >= 4) { weak += 2; quad.push(TYPE_FR[t]); } else if (e >= 2) weak += 1;
  }
  // Une double faiblesse ×4 (Dracaufeu contre Roche) se paie en plus : un seul coup et c'est fini.
  const w = (weak <= 2 ? 1 : weak >= 5 ? -1 : 0) - (quad.length ? RULES.quadWeakness : 0);
  if (w) reasons.push([w > 0 ? "+" : "-", w > 0 ? "Peu de faiblesses" : weak >= 5 ? `Beaucoup de faiblesses${quad.length ? ` (dont ×4 contre ${quad.join(", ")})` : ""}` : `Double faiblesse ×4 contre ${quad.join(", ")}`]);
  // Attaques naturelles : la meilleure attaque apprise sans CT (×1,5 si elle est de son type),
  // pour ne pas se retrouver bloqué sans CT. Mania (90) compte pour Nidoking même si elle n'est pas de son type.
  const stab = naturalStab(pokemon, gen);
  const best = bestNatural(pokemon, gen);
  const bp = best ? best.score : 0;
  let n = bp >= 110 ? 2 : bp >= 75 ? 1 : 0;
  // Une CS de son type compte presque comme une attaque naturelle : elle s'utilise autant qu'on veut et on l'a
  // forcément dans l'aventure (Léviator avec Surf en Gen 1).
  // Idem pour une CT donnée par l'histoire, qu'on a forcément (Gen 1 : Psyko de M. Psy à Safrania, CT des champions).
  const sure = l => /^CS/.test(tmLabel(l.move.id) || "") || (GIFT_TMS[currentGameId()] || GIFT_TMS[gen] || []).includes(l.move.id);
  const hmStab = pokemon.learnset
    .filter(l => l.method === "M" && sure(l) && l.move.power && pokemon.types.includes(l.move.type) &&
      moveCategory(l.move, gen) !== "status" && !avoided(l.move, pokemon) && (l.move.accuracy ?? 100) >= 90)
    .sort((x, y) => y.move.power - x.move.power)[0];
  // Seulement s'il frappe fort avec : Force pour Mélodelfe (70 en Attaque) ne le rend pas autonome.
  const hmStat = hmStab ? (moveCategory(hmStab.move, gen) === "physical" ? atk : spa) : 0;
  if (hmStab && hmStat >= RULES.sureMoveStatMin && n < 2 && hmStab.move.power * 1.5 > bp) {
    const hn = hmStab.move.power * 1.5 >= 110 ? 2 : 1;
    const isHM = /^CS/.test(tmLabel(hmStab.move.id) || "");
    if (hn > n) { n = hn; reasons.push(["+", `${tmLabel(hmStab.move.id)} ${hmStab.move.name} (puissance ${hmStab.move.power}, de son type) : ${isHM ? "une CS se garde toute l'aventure" : "une CT qu'on reçoit forcément dans l'histoire"}`]); }
  }
  const talent = boostingAbility(pokemon, gen);
  if (talent) reasons.push(["+", `Talent ${talent.name} : il renforce ses attaques (compté dans les dégâts)`]);
  if (stab) reasons.push([stab.move.power >= 60 ? "+" : "-", `Sans CT : ${stab.move.name} (niv. ${stab.level}${stab.from ? ` en tant que ${stab.from}` : ""}, puissance ${stab.move.power})${stab.move.power < 60 ? ", un peu juste" : ""}`]);
  else reasons.push(["-", "Aucune attaque de son type sans CT avant le niveau 50 : risque d'être bloqué"]);
  if (best && (!stab || best.move.id !== stab.move.id) && best.score > (stab ? stab.move.power * 1.5 : 0))
    reasons.push(["+", `Mais ${best.move.name} (niv. ${best.level}, puissance ${best.move.power}) sans CT dépanne bien`]);
  // Si le build proposé doit garder une attaque avec un défaut (Close Combat, Rapace…) faute de mieux,
  // il s'affaiblit en combattant : petit malus.
  let m = 0;
  const kit = defaultMoves(pokemon, gen);
  // Peu de PP : seulement s'il n'a pas d'autre vraie attaque à côté (Feunard qui n'a que Déflagration).
  const backup = kit.some(mv => mv.power >= 70 && !lowPP(mv) && drawbackFactor(mv) === 1 && lowAccuracyFactor(mv) === 1);
  const flawed = kit.filter(mv => mv.power && (drawbackFactor(mv) < 1 || lowAccuracyFactor(mv) < 1 || (lowPP(mv) && !backup)));
  if (flawed.length) {
    // Une baisse de stats ou un contrecoup coûte plus qu'une précision un peu juste (Mégacorne, 85 %).
    m = flawed.some(mv => drawbackFactor(mv) < 1) ? -1 : -0.5;
    reasons.push(["-", `Doit compter sur ${flawed.map(mv => `${mv.name} (${drawbackNote(mv) ?? (lowAccuracyFactor(mv) < 1 ? "peu précise" : `${mv.pp} PP seulement`)})`).join(", ")} faute de mieux : il s'affaiblit en combattant`]);
  }
  // Démarrage : au moment où on l'obtient, a-t-il vite une vraie attaque (sans CT) ? Lippoutou en Rouge n'a
  // qu'Écras'Face jusqu'à Poing Glace au niveau 31.
  let st = 0;
  // Sans niveau connu (échange avec un PNJ…), on estime d'après les badges.
  const startLevel = first.avail ?? av ?? (badges != null ? Math.min(60, 12 + badges * 6) : null);
  if (startLevel != null) {
    const soon = startLevel + 10;
    const form = formAt(pokemon, soon);
    if (form) {
      const eff = m => m.power * (form.types.includes(m.type) ? 1.5 : 1) * Math.min(1, (m.accuracy ?? 100) / 100);
      const early = movesAt(form, soon).filter(m => moveCategory(m, gen) !== "status");
      const bestEarly = early.sort((x, y) => eff(y) - eff(x))[0];
      if (!bestEarly || eff(bestEarly) < 50) {
        st = -1;
        const later = levelUpAttacks(pokemon, gen).find(l => eff(l.move) >= 50 && (l.level || 1) > soon && !avoided(l.move, pokemon));
        reasons.push(["-", `Démarrage lent : au début, ${bestEarly ? `il n'a que ${bestEarly.name}` : "il n'a aucune vraie attaque"}${later ? `, il faut attendre le niveau ${later.level} pour ${later.move.name}` : ""}`]);
      }
    }
  }
  // Choix d'attaques (idée de Micha) : 3 types d'attaques puissantes qu'il utilise bien et qui sont pratiques,
  // c'est un très bon choix. « Bien » : sa stat pour cette attaque est correcte (Voltali en Gen 1, 65 en Attaque, ne
  // profite pas des CT physiques). « Pratique » : précise, sans défaut, par niveau ou CT/CS hors casino.
  const MP = RULES.movePool;
  const poolTypes = new Set(pokemon.learnset
    .filter(l => usableLearn(l) && l.move.power >= 70 && moveCategory(l.move, gen) !== "status" && !avoided(l.move, pokemon) &&
      drawbackFactor(l.move) === 1 && (l.move.accuracy ?? 100) >= RULES.lowAccuracy && !lowPP(l.move) &&
      (moveCategory(l.move, gen) === "physical" ? atk : spa) >= MP.statMin &&
      // Une attaque Normal n'élargit pas le choix d'attaques, sauf pour un Pokémon Normal (Micha).
      (l.move.type !== "normal" || !MP.normalOnlyForNormal || pokemon.types.includes("normal")))
    .map(l => l.move.type));
  const mp = poolTypes.size >= MP.great ? 1 : poolTypes.size >= MP.good ? 0 : -1;
  reasons.push([mp >= 0 ? "+" : "-", mp >= 1
    ? `Très bon choix d'attaques : ${poolTypes.size} types d'attaques puissantes qu'il utilise bien (niveau ou CT)`
    : mp === 0 ? `Choix d'attaques correct : ${poolTypes.size} types d'attaques puissantes qu'il utilise bien`
    : `Peu de choix d'attaques : ${poolTypes.size ? "un seul type" : "aucune"} d'attaque puissante qu'il utilise bien`]);
  // Variété : combien de types son build touche en super efficace. Raichu n'a presque que de l'Électrik.
  const built = defaultMoves(pokemon, gen).filter(mv => mv.power && moveCategory(mv, gen) !== "status");
  const superTypes = typesOfGen(gen).filter(t => built.some(mv => effectiveness(mv.type, [t], gen) >= 2)).length;
  const attackTypes = new Set(built.map(mv => mv.type)).size;
  // Types qu'aucune de ses attaques ne touche au moins normalement (résistance ou immunité).
  const badTypes = typesOfGen(gen).filter(t => !built.some(mv => effectiveness(mv.type, [t], gen) >= 1)).length;
  const vr = superTypes >= 10 || (badTypes === 0 && superTypes >= 6) ? 1 : badTypes >= 3 || superTypes <= 2 ? -1 : 0;
  if (vr) reasons.push([vr > 0 ? "+" : "-", vr > 0
    ? `Attaques variées : super efficace contre ${superTypes} types`
    : `Peu de variété : super efficace contre ${superTypes} types seulement${badTypes ? `, et ${badTypes} types lui résistent` : ""}`]);
  // Sur 13 : disponibilité 3, attaque 4 (celle de ses attaques de son type), total 1, vitesse −1 à 2, résistance 1, total 2, faiblesses ±1, attaques sans CT 2.
  // Avec un très grand choix de CT, on ne reste pas bloqué même si ses attaques par niveau sont faibles.
  const nEff = mp >= 1 && n < 1 ? 1 : n;
  if (nEff > n) reasons.push(["+", "Ses CT compensent ses attaques apprises par niveau"]);
  // Contre les champions, une fois qu'on l'a (« Au fil de l'aventure ») : la note globale doit aller dans le même sens.
  let pr = 0;
  const bosses = gameBosses();
  const prog = bosses ? progression(pokemon, bosses, gen) : null;
  if (prog?.mean != null && prog.present >= 3) {
    if (prog.mean >= 2.4) { pr = 0.5; reasons.push(["+", "À l'aise contre la plupart des champions, une fois qu'on l'a"]); }
    else if (prog.mean < 1) { pr = -1; reasons.push(["-", "En difficulté contre la plupart des champions, même avec les CT disponibles"]); }
    else if (prog.mean < 1.4) { pr = -0.5; reasons.push(["-", "Souvent en difficulté contre les champions"]); }
  }
  // Ce qui coûte du temps de jeu : casino, retard de niveau à rattraper, courbe d'expérience lente (Minidraco, Lokhlass).
  let cost = 0;
  // Draco « après 3 badges » parce que Minidraco est un lot du casino (le Parc Safari, lui, demande 4 badges).
  let viaCasino = first.casino, catchFrom = first;
  for (let q = first.prevoRef; !first.catchLevel && q && q.badges === badges; q = q.prevoRef) {
    if (q.catchLevel) { viaCasino = q.casino; catchFrom = q; break; }
  }
  if (viaCasino && RULES.timeCosts.casino) { cost += 0.5; reasons.push(["-", `Le plus tôt, c'est au casino : il faut gagner beaucoup de jetons`]); }
  if (badges != null && catchFrom.catchLevel && RULES.timeCosts.relevel) {
    const teamLevel = Math.min(60, 12 + badges * 6);
    if (badges >= RULES.relevelMinBadges && teamLevel - catchFrom.catchLevel >= RULES.relevelGap) {
      cost += 0.5;
      reasons.push(["-", `Arrive au niveau ${catchFrom.catchLevel}${catchFrom !== pokemon ? ` (${catchFrom.name})` : ""} quand ton équipe est vers le niveau ${teamLevel} : il faut le faire remonter`]);
    }
  }
  // Jouable tout le long (Micha : Scarhino en Argent n'a que des attaques Normal jusqu'à Mégacorne au niv. 54, c'est un
  // poids mort pendant l'aventure). On regarde ses attaques sans CT tous les 5 niveaux, de son obtention au niveau 45 :
  // a-t-il une bonne attaque (de son type, puissance 60 ou plus ; ou une autre de puissance 80 ou plus), sans défaut ?
  const PL = RULES.playable;
  let playShare = null;
  if (PL?.on && startLevel != null && startLevel < PL.toLevel) {
    // CT et CS (Micha : des CT intéressantes tout le long de l'histoire, ça compte aussi) : seulement une fois qu'on
    // les a (badges estimés d'après le niveau : 12 + 6 par badge) ; jeux sans dates des CT : à partir du niveau 30.
    const machines = pokemon.learnset.filter(l => l.method === "M" && l.move.power && usableLearn(l));
    const tmFrom = l => {
      if ((GIFT_TMS[currentGameId()] || GIFT_TMS[gen] || []).includes(l.move.id)) return 0;
      const b = tmBadges(l.move.id);
      return b === undefined ? PL.unknownTmLevel : b >= 9 ? 99 : 12 + 6 * b;
    };
    // Une attaque Normal ne rend pas un Pokémon jouable, sauf s'il est de type Normal (Micha : « des attaques normales »).
    const good = (m, f) => m.power && moveCategory(m, gen) !== "status" && !avoided(m, f) && drawbackFactor(m) === 1 &&
      (m.accuracy ?? 100) >= RULES.lowAccuracy && (m.type !== "normal" || f.types.includes("normal")) &&
      (f.types.includes(m.type) ? m.power >= PL.stabPower : m.power >= PL.otherPower);
    let ok = 0, n = 0, firstOk = null;
    for (let lv = Math.max(PL.fromLevel, startLevel); lv <= PL.toLevel; lv += PL.step) {
      const f = formAt(pokemon, lv, null, gen) || pokemon;
      n++;
      const tms = machines.filter(l => tmFrom(l) <= lv).map(l => l.move);
      if ([...movesAt(f, lv, gen), ...tms].some(m => good(m, f))) { ok++; if (firstOk == null) firstOk = lv; }
    }
    const share = n ? ok / n : 1;
    playShare = share;
    if (share < PL.okShare) {
      const pen = share < PL.badShare ? PL.badPenalty : PL.midPenalty;
      cost += pen;
      reasons.push(["-", firstOk == null
        ? `Pas de bonne attaque (niveau ou CT déjà obtenue) avant le niveau ${PL.toLevel} : un poids mort pendant l'aventure`
        : `Pas de bonne attaque (niveau ou CT déjà obtenue) avant le niveau ${firstOk} environ : peu jouable une bonne partie de l'aventure`]);
    }
  }
  if (pokemon.slowGrowth && RULES.timeCosts.slowGrowth) { cost += 0.5; reasons.push(["-", "Monte lentement en niveau (courbe d'expérience lente)"]); }
  // Reçu par échange avec un PNJ (M. Mime contre Abra) : il gagne 50 % d'expérience en plus, il rattrape vite.
  const traded = catchFrom.how?.locations?.length && catchFrom.how.locations.every(l => l[1] === "Échange PNJ");
  if (traded) { cost -= 0.5; reasons.push(["+", `Reçu par échange${catchFrom !== pokemon ? ` (${catchFrom.name})` : ""} : il gagne 50 % d'expérience en plus`]); }
  // Poids de « Mes règles » (1 partout par défaut).
  const W = RULES.weights;
  // Les poids changent l'équilibre entre les critères, pas le niveau des notes : on ramène le total au même
  // maximum qu'avec les poids normaux (attaque 4, vitesse 2, résistance 2, faiblesses 1, attaques 4).
  const MAX = { attack: 4, speed: 2, bulk: 2, weakness: 1, moves: 4 };
  const maxW = Object.keys(MAX).reduce((t, k) => t + MAX[k] * W[k], 0);
  const scale = maxW > 0 ? Object.values(MAX).reduce((t, x) => t + x, 0) / maxW : 1;
  const weighted = W.attack * o + W.speed * v + W.bulk * (r + s) + W.weakness * w + W.moves * (nEff + m + vr + st + mp);
  const total = a + scale * weighted + pr - lateRest - cost;
  const G = RULES.grades;
  let grade = total >= G.A ? "A" : total >= G.B ? "B" : total >= G.C ? "C" : "D";
  // La note globale reste entre la plus mauvaise et la meilleure note du parcours (Braségali : B partout → B).
  const phaseGrades = prog ? prog.phases.map(ph => ph.grade).filter(Boolean) : [];
  if (phaseGrades.length >= 2) {
    const ORDER = "DCBA";
    const lo = Math.min(...phaseGrades.map(g => ORDER.indexOf(g))), hi = Math.max(...phaseGrades.map(g => ORDER.indexOf(g)));
    // Les champions font monter la note d'une lettre au plus (Feunard en Bleu : C de base, pas A).
    const cur = ORDER.indexOf(grade), fixed = Math.min(Math.max(cur, ORDER.indexOf(G.raiseCap)), cur + G.maxRaise, Math.max(lo, Math.min(hi, cur)));
    if (fixed !== cur) {
      grade = ORDER[fixed];
      reasons.push([fixed < cur ? "-" : "+", fixed < cur
        ? `Ramené à ${grade} : contre les champions, il ne fait jamais mieux que ${grade}`
        : `Remonté à ${grade} : contre les champions, il fait toujours au moins ${grade}`]);
    }
  }
  // Mauvaise catégorie : ses attaques de son type passent par sa stat faible (Krabboss en Gen 1 : 130 en Attaque,
  // mais l'Eau est spéciale et il n'a que 50 en Spécial). Il ne dépasse pas C, même s'il passe contre les champions.
  const WC = RULES.wrongCategory;
  const otherStat = offCat === "physical" ? spa : atk;
  // Sauf s'il a une grosse attaque dans sa bonne catégorie (Spectrum en Gen 1 : Psyko et Tonnerre, spéciales).
  const goodCat = offCat === "physical" ? "special" : "physical";
  const rescue = pokemon.learnset.find(l => usableLearn(l) && l.move.power >= WC.rescuePower && moveCategory(l.move, gen) === goodCat &&
    !avoided(l.move, pokemon) && drawbackFactor(l.move) === 1 && !lowPP(l.move) && (l.move.accuracy ?? 100) >= RULES.lowAccuracy);
  if (WC.on && offCat && !rescue && off < WC.statMax && otherStat - off >= WC.gap && "DCBA".indexOf(grade) > "DCBA".indexOf(WC.cap)) {
    grade = WC.cap;
    reasons.push(["-", `Pas plus que ${WC.cap} : ses attaques de son type utilisent ${offName === "Attaque" ? "son Attaque" : `son ${offName}`} (${off}), pas ${offCat === "physical" ? (gen === 1 ? "son Spécial" : "son Attaque Spéciale") : "son Attaque"} (${otherStat})`]);
  }
  // Pas de A s'il est en difficulté contre un des champions (Dracaufeu contre Pierre en Bleu).
  // Au début du jeu, ça compte moins (Micha) : on ne regarde pas les 3 premières arènes (Nidoking contre Pierre).
  let gymNo = 0;
  const hardFight = prog?.checks?.find(c => {
    const early = c.boss.role === "Champion d'arène" && ++gymNo <= G.hardIgnoreFirstGyms;
    return !early && c.verdict === "hard" && (!c.tmHelp || c.tmHelp.verdict === "hard");
  });
  if (G.noHardForA && grade === "A" && hardFight) {
    grade = "B";
    reasons.push(["-", `Pas de A : en difficulté contre ${hardFight.boss.name}`]);
  }
  // Obtenu tard (Tauros au Parc Safari, après 4 badges) : on fait la moitié de l'aventure sans lui.
  if (grade === "A" && badges != null && badges >= G.lateBadgesNoA && badges < 9) {
    grade = "B";
    reasons.push(["-", `Pas de A : on ne l'a qu'${badgeText(badges)}, on fait la moitié de l'aventure sans lui`]);
  }
  // Obtenu seulement après la Ligue (Mewtwo) : il ne sert pas pendant l'aventure.
  if (badges != null && badges >= 9 && "DCBA".indexOf(grade) > "DCBA".indexOf(G.postgameMax)) {
    grade = G.postgameMax;
    reasons.push(["-", `Pas plus que ${G.postgameMax} : on ne l'a qu'après la Ligue, il ne sert pas pendant l'aventure`]);
  }
  if (lateCap && grade === "A") {
    grade = "B";
    reasons.push(["-", `Pas plus que B : on passe presque toute l'aventure avec ${first.name}, ${pokemon.name} n'arrive qu'à la fin`]);
  }
  return { grade, total, reasons, stab, start, badges, startFrom: first !== pokemon ? first.name : null, prog, playShare };
}

// « dès le départ », « après 3 badges », « après la Ligue »…
export function badgeText(b) {
  if (b === 0) return "dès le départ";
  if (b >= 10) return "tout à la fin du jeu";
  if (b === 9) return "après la Ligue";
  return `après ${b} badge${b > 1 ? "s" : ""}`;
}

// Texte court pour la liste : « dès le départ », « 3 badges », « dès niv. 15 ».
export function whenText(r) {
  if (!r) return null;
  if (r.badges != null) return r.badges === 0 ? "dès le départ" : r.badges >= 9 ? badgeText(r.badges) : `après ${r.badges} badge${r.badges > 1 ? "s" : ""}`;
  return r.start != null ? `dès niv. ${r.start}` : null;
}

// Évolution par pierre ou objet : la forme évoluée apprend souvent peu d'attaques. Si la pré-évolution apprend
// une bonne attaque de son type plus tard (Pikachu : Tonnerre au niveau 26), mieux vaut attendre avant d'évoluer.
export function waitBeforeEvolving(pokemon, gen) {
  if (!RULES.waitBeforeStone) return null;
  const evo = pokemon.how?.evolution, prev = pokemon.prevoRef;
  if (!evo || /Niv\./.test(evo) || !prev) return null;
  const own = new Set(pokemon.learnset.filter(l => l.method === "L" && (l.level || 1) > 1 && (l.level || 1) <= 60).map(l => l.move.id));
  let best = null;
  for (const l of prev.learnset) {
    const m = l.move;
    if (l.method !== "L" || (l.level || 1) <= 1 || (l.level || 1) > 50 || own.has(m.id) || !m.power) continue;
    if (!pokemon.types.includes(m.type) || moveCategory(m, gen) === "status" || avoided(m, prev)) continue;
    const score = m.power * softFlaw(m) * Math.min(1, (m.accuracy ?? 100) / 100);
    if (!best || score > best.score) best = { move: m, level: l.level, from: prev.name, score };
  }
  // Attendre au-delà du niveau 40 n'est pas réaliste ; et inutile si la forme évoluée a déjà une bonne attaque à elle.
  if (!best || best.level > 40 || best.move.power < 60) return null;
  // Ses attaques de niveau 1 ne comptent pas : après une pierre, il ne les a pas (Raichu et Tonnerre en Gen 3).
  const ownStab = pokemon.learnset.filter(l => l.method === "L" && (l.level || 1) > 1 && (l.level || 1) <= 50 && l.move.power &&
    pokemon.types.includes(l.move.type) && moveCategory(l.move, gen) !== "status");
  if (Math.max(0, ...ownStab.map(l => l.move.power)) >= 60) return null;
  // Seulement si c'est nettement mieux que ce qu'il sait déjà au moment où on peut le faire évoluer.
  if (!best) return null;
  const before = prev.learnset.filter(l => l.method === "L" && (l.level || 1) <= (pokemon.avail ?? 1) && l.move.power &&
    pokemon.types.includes(l.move.type) && moveCategory(l.move, gen) !== "status");
  const known = Math.max(0, ...before.map(l => l.move.power));
  return best.score >= known * 1.3 ? best : null;
}

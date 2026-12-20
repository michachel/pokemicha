// Note « solo » d'un Pokémon : est-ce un bon choix pour une partie sans échange ?
// Critères : disponibilité, attaque, vitesse, résistance, total des stats, faiblesses, attaques apprises sans CT.
import { moveCategory, typesOfGen, effectiveness, TYPE_FR } from "./types";
import { drawbackFactor, drawbackNote, lowAccuracyFactor, defaultMoves } from "./team";

// Attaques apprises par niveau, y compris celles apprises avant d'évoluer (pré-évolutions, jusqu'au niveau
// où on obtient ce Pokémon). `from` indique sous quelle forme elle s'apprend.
export function naturalLearnset(pokemon) {
  const out = pokemon.learnset.filter(l => l.method === "L").map(l => ({ ...l, from: null }));
  const known = new Set(out.map(l => l.move.id));
  let prev = pokemon.prevoRef, cap = pokemon.avail ?? 100;
  while (prev) {
    for (const l of prev.learnset) {
      if (l.method !== "L" || (l.level || 1) > cap || known.has(l.move.id)) continue;
      known.add(l.move.id);
      out.push({ ...l, from: prev.name });
    }
    cap = Math.min(cap, prev.avail ?? cap);
    prev = prev.prevoRef;
  }
  return out;
}

// Pour ne pas être bloqué, une attaque avec un défaut dépanne quand même : on la compte un peu moins seulement.
const softFlaw = m => Math.max(0.85, drawbackFactor(m) * lowAccuracyFactor(m));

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
  if (first !== pokemon && av != null && (badges != null || start != null)) {
    const late = av > 50 ? 2 : av > 40 ? 1 : 0;
    a = Math.max(0, a - late);
    const evo = pokemon.how?.evolution;
    if (evo && !/Niv\./.test(evo)) {
      // Bonheur, pierre, objet… : pas de niveau fixe, on dit comment il évolue plutôt qu'un niveau trompeur.
      reasons.push([late ? "-" : "?", `Forme finale sans niveau fixe : ${evo}${/Bonheur/.test(evo) ? " (il faut le garder longtemps dans l'équipe)" : ""}`]);
    } else {
      reasons.push([late ? "-" : "+", `Atteint sa forme finale au niveau ${av}${late ? ", c'est tard" : ", sans problème"}`]);
    }
  }
  // Statistiques : ce qui compte en solo, c'est frapper fort, frapper en premier et encaisser.
  const [hp, atk, def, spa, spd, spe] = pokemon.stats;
  const off = Math.max(atk, spa);
  const o = off >= 120 ? 4 : off >= 110 ? 3 : off >= 90 ? 2 : off >= 75 ? 1 : 0;
  reasons.push([o >= 2 ? "+" : "-", `${["Attaque faible", "Attaque moyenne", "Bonne attaque", "Très forte attaque", "Attaque énorme"][o]} (${off} en ${atk >= spa ? "Attaque" : "Attaque Spéciale"})`]);
  const v = spe >= 95 ? 2 : spe >= 70 ? 1 : spe >= 50 ? 0 : -1;
  reasons.push([v >= 1 ? "+" : "-", `${["Très lent", "Plutôt lent", "Vitesse correcte", "Rapide"][v + 1]} (Vitesse ${spe})${v < 1 ? " : il prendra souvent le premier coup" : ""}`]);
  const bulk = hp + def + spd;
  const r = bulk >= 280 ? 1 : 0;
  if (r) reasons.push(["+", `Encaisse bien (PV + Défenses = ${bulk})`]);
  const bst = pokemon.bst;
  const s = bst >= 520 ? 2 : bst >= 450 ? 1 : 0;
  reasons.push([s >= 1 ? "+" : "-", `Statistiques ${["faibles", "correctes", "excellentes"][s]} (total ${bst})`]);
  // Faiblesses (une double faiblesse ×4 compte pour deux).
  let weak = 0, quad = [];
  for (const t of typesOfGen(gen)) {
    const e = effectiveness(t, pokemon.types, gen);
    if (e >= 4) { weak += 2; quad.push(TYPE_FR[t]); } else if (e >= 2) weak += 1;
  }
  const w = weak <= 2 ? 1 : weak >= 5 ? -1 : 0;
  if (w) reasons.push([w > 0 ? "+" : "-", w > 0 ? "Peu de faiblesses" : `Beaucoup de faiblesses${quad.length ? ` (dont ×4 contre ${quad.join(", ")})` : ""}`]);
  // Attaques naturelles : la meilleure attaque apprise sans CT (×1,5 si elle est de son type),
  // pour ne pas se retrouver bloqué sans CT. Mania (90) compte pour Nidoking même si elle n'est pas de son type.
  const stab = naturalStab(pokemon, gen);
  const best = bestNatural(pokemon, gen);
  const bp = best ? best.score : 0;
  const n = bp >= 110 ? 2 : bp >= 75 ? 1 : 0;
  if (stab) reasons.push([stab.move.power >= 60 ? "+" : "-", `Sans CT : ${stab.move.name} (niv. ${stab.level}${stab.from ? ` en tant que ${stab.from}` : ""}, puissance ${stab.move.power})${stab.move.power < 60 ? ", un peu juste" : ""}`]);
  else reasons.push(["-", "Aucune attaque de son type sans CT avant le niveau 50 : risque d'être bloqué"]);
  if (best && (!stab || best.move.id !== stab.move.id) && best.score > (stab ? stab.move.power * 1.5 : 0))
    reasons.push(["+", `Mais ${best.move.name} (niv. ${best.level}, puissance ${best.move.power}) sans CT dépanne bien`]);
  // Si le build proposé doit garder une attaque avec un défaut (Close Combat, Rapace…) faute de mieux,
  // il s'affaiblit en combattant : petit malus.
  let m = 0;
  const flawed = defaultMoves(pokemon, gen).filter(mv => mv.power && (drawbackFactor(mv) < 1 || lowAccuracyFactor(mv) < 1));
  if (flawed.length) {
    // Une baisse de stats ou un contrecoup coûte plus qu'une précision un peu juste (Mégacorne, 85 %).
    m = flawed.some(mv => drawbackFactor(mv) < 1) ? -1 : -0.5;
    reasons.push(["-", `Doit compter sur ${flawed.map(mv => `${mv.name} (${drawbackNote(mv) ?? "peu précise"})`).join(", ")} faute de mieux : il s'affaiblit en combattant`]);
  }
  // Sur 14 : disponibilité 3, attaque 4, vitesse −1 à 2, résistance 1, total 2, faiblesses ±1, attaques sans CT 2.
  const total = a + o + v + r + s + w + n + m;
  const grade = total >= 9.5 ? "A" : total >= 7 ? "B" : total >= 5 ? "C" : "D";
  return { grade, total, reasons, stab, start, badges, startFrom: first !== pokemon ? first.name : null };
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

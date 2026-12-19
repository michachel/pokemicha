// Note « solo » d'un Pokémon : est-ce un bon choix pour une partie sans échange ?
// Trois critères notés de 0 à 3 : disponibilité, statistiques, attaques apprises sans CT.
import { moveCategory } from "./types";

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

// Meilleure attaque de son type apprise par niveau (sans CT) avant le niveau `upTo`.
export function naturalStab(pokemon, gen, upTo = 50) {
  let best = null;
  for (const l of naturalLearnset(pokemon)) {
    if ((l.level || 1) > upTo) continue;
    const m = l.move;
    if (!m.power || moveCategory(m, gen) === "status" || !pokemon.types.includes(m.type)) continue;
    if (!best || m.power > best.move.power || (m.power === best.move.power && l.level < best.level)) best = { move: m, level: l.level || 1, from: l.from };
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
  // Disponibilité
  let a;
  const av = pokemon.avail;
  if (av == null) { a = 1.5; reasons.push(["?", "Moment d'obtention inconnu pour ce jeu"]); }
  else if (av <= 15) { a = 3; reasons.push(["+", `Obtenable très tôt (dès le niveau ${av} environ)`]); }
  else if (av <= 25) { a = 2; reasons.push(["+", `Obtenable assez tôt (niveau ${av} environ)`]); }
  else if (av <= 40) { a = 1; reasons.push(["-", `Obtenable en milieu d'aventure (niveau ${av} environ)`]); }
  else { a = 0; reasons.push(["-", `Obtenable tard (niveau ${av} environ)`]); }
  // Statistiques
  const bst = pokemon.bst;
  const s = bst >= 520 ? 3 : bst >= 470 ? 2 : bst >= 400 ? 1 : 0;
  reasons.push([s >= 2 ? "+" : "-", `Statistiques ${["faibles", "moyennes", "bonnes", "excellentes"][s]} (total ${bst})`]);
  // Attaques naturelles
  const stab = naturalStab(pokemon, gen);
  const n = !stab ? 0 : stab.move.power >= 80 ? 3 : stab.move.power >= 60 ? 2 : 1;
  reasons.push(stab
    ? [n >= 2 ? "+" : "-", `Sans CT : ${stab.move.name} (niv. ${stab.level}${stab.from ? ` en tant que ${stab.from}` : ""}, puissance ${stab.move.power})${n < 2 ? ", un peu juste" : ""}`]
    : ["-", "Aucune attaque de son type sans CT avant le niveau 50 : risque d'être bloqué"]);
  const total = a + s + n;
  const grade = total >= 7 ? "A" : total >= 5 ? "B" : total >= 3 ? "C" : "D";
  return { grade, total, reasons, stab };
}

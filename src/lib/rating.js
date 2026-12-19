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
    // On compare puissance × la bonne statistique (Hydro-Queue physique avant Hydrocanon spécial pour Léviator).
    const value = m.power * pokemon.stats[moveCategory(m, gen) === "physical" ? 1 : 3];
    if (!best || value > best.value || (value === best.value && l.level < best.level)) best = { move: m, level: l.level || 1, from: l.from, value };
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
    reasons.push([late ? "-" : "+", `Atteint sa forme finale au niveau ${av}${late ? ", c'est tard" : ", sans problème"}`]);
  }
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

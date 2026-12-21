// Règles du site : src/rules.json, avec les réglages perso de « Mes règles » (mode expert) par-dessus.
// Les réglages sont lus au chargement de la page : après un changement, on recharge.
import BASE from "../rules.json";

const KEY = "pokebuilder:rules";

// Réglages proposés dans « Mes règles ». `apply` transforme les règles de base selon la valeur choisie.
export const SETTINGS = [
  { key: "casino", kind: "bool", def: true, label: "Éviter les CT du casino", hint: "Elles ne sont jamais proposées.",
    apply: (r, v) => { if (!v) r.casinoTms = {}; } },
  { key: "lowAccuracy", kind: "number", def: BASE.lowAccuracy, min: 50, max: 100, step: 5, label: "Précision minimale d'une attaque (%)",
    hint: "En dessous, l'attaque n'est prise que s'il n'y a rien d'autre.", apply: (r, v) => { r.lowAccuracy = v; } },
  { key: "avoid", kind: "bool", def: true, label: "Éviter les attaques à défaut", hint: "Recharge, 2 tours, auto-K.O., baisse de ses stats…",
    apply: (r, v) => { if (!v) r.avoidMoves = []; } },
  { key: "lateLevel", kind: "number", def: BASE.lateLevel, min: 30, max: 100, step: 5, label: "Niveau maximal des attaques apprises",
    hint: "Une attaque apprise plus tard n'est pas proposée.", apply: (r, v) => { r.lateLevel = v; } },
  { key: "gift", kind: "bool", def: true, label: "Compter les CT données par l'histoire", hint: "Gen 1 : Psyko, Tonnerre, Bulles d'O, Méga-Sangsue.",
    apply: (r, v) => { if (!v) r.giftTms = {}; } },
  { key: "sureMoveStatMin", kind: "number", def: BASE.sureMoveStatMin, min: 0, max: 150, step: 5, label: "Stat minimale pour qu'une CS compte",
    hint: "Une CS de son type compte comme attaque sans CT s'il frappe au moins aussi fort.", apply: (r, v) => { r.sureMoveStatMin = v; } },
  { key: "mustGive", kind: "bool", def: true, label: "Toujours donner Laser Glace et Tonnerre", hint: "À celui de l'équipe qui y gagne le plus.",
    apply: (r, v) => { if (!v) r.mustGive = []; } },
  { key: "fly", kind: "bool", def: true, label: "Compter Vol dans les CS à prévoir", hint: "Jusqu'à la 6e génération.",
    apply: (r, v) => { if (!v) r.flyHmUntilGen = 0; } },
  { key: "gen1Crit", kind: "bool", def: true, label: "Coups critiques selon la Vitesse (Gen 1)", hint: "Dans les combats contre les champions.",
    apply: (r, v) => { r.gen1Crit = v; } },
  { key: "bossLevelEdge", kind: "number", def: BASE.bossLevelEdge, min: 0, max: 10, step: 1, label: "Niveaux d'avance sur les champions",
    hint: "Ton Pokémon a ce nombre de niveaux de plus que le meilleur Pokémon du champion.", apply: (r, v) => { r.bossLevelEdge = v; } },
];

export function loadMyRules() {
  try { return (typeof localStorage !== "undefined" && JSON.parse(localStorage.getItem(KEY))) || {}; } catch { return {}; }
}
export function saveMyRules(values) {
  try { if (Object.keys(values).length) localStorage.setItem(KEY, JSON.stringify(values)); else localStorage.removeItem(KEY); } catch { /* stockage bloqué */ }
}

function build(values) {
  const r = structuredClone(BASE);
  for (const s of SETTINGS) if (s.key in values && values[s.key] !== s.def) s.apply(r, values[s.key]);
  return r;
}

export const MY_RULES = loadMyRules();
// Réglages perso actifs (différents de la règle de base).
export const changedRules = SETTINGS.filter(s => s.key in MY_RULES && MY_RULES[s.key] !== s.def);
export const RULES = build(MY_RULES);

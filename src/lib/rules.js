// Règles du site : src/rules.json, avec les réglages perso de « Mes règles » (mode expert) par-dessus.
// Les réglages sont lus au chargement de la page : après un changement, on recharge.
import BASE from "../rules.json";

const KEY = "pokebuilder:rules";

// Réglages proposés dans « Mes règles ». `apply` transforme les règles de base selon la valeur choisie.
export const SETTINGS = [
  { key: "casino", kind: "bool", def: true, group: "Attaques et CT", label: "Éviter les CT du casino", hint: "Elles ne sont jamais proposées.",
    apply: (r, v) => { if (!v) r.casinoTms = {}; } },
  { group: "Attaques et CT", key: "lowAccuracy", kind: "number", def: BASE.lowAccuracy, min: 50, max: 100, step: 5, label: "Précision minimale d'une attaque (%)",
    hint: "En dessous, l'attaque n'est prise que s'il n'y a rien d'autre.", apply: (r, v) => { r.lowAccuracy = v; } },
  { group: "Attaques et CT", key: "avoid", kind: "bool", def: true, label: "Éviter les attaques à défaut", hint: "Recharge, 2 tours, auto-K.O., baisse de ses stats…",
    apply: (r, v) => { if (!v) r.avoidMoves = []; } },
  { group: "Attaques et CT", key: "lateLevel", kind: "number", def: BASE.lateLevel, min: 30, max: 100, step: 5, label: "Niveau maximal des attaques apprises",
    hint: "Une attaque apprise plus tard n'est pas proposée.", apply: (r, v) => { r.lateLevel = v; } },
  { group: "Attaques et CT", key: "gift", kind: "bool", def: true, label: "Compter les CT données par l'histoire", hint: "Gen 1 : Psyko, Tonnerre, Bulles d'O, Méga-Sangsue.",
    apply: (r, v) => { if (!v) r.giftTms = {}; } },
  { group: "Attaques et CT", key: "sureMoveStatMin", kind: "number", def: BASE.sureMoveStatMin, min: 0, max: 150, step: 5, label: "Stat minimale pour qu'une CS compte",
    hint: "Une CS de son type compte comme attaque sans CT s'il frappe au moins aussi fort.", apply: (r, v) => { r.sureMoveStatMin = v; } },
  { group: "Attaques et CT", key: "statusMoves", kind: "bool", def: BASE.statusMoves, label: "Proposer des attaques de statut",
    hint: "Cage Éclair, Toxik, Feu Follet, Hypnose… dans les builds proposés.", apply: (r, v) => { r.statusMoves = v; } },
  { group: "Attaques et CT", key: "mustGive", kind: "bool", def: true, label: "Toujours donner Laser Glace et Tonnerre", hint: "À celui de l'équipe qui y gagne le plus.",
    apply: (r, v) => { if (!v) r.mustGive = []; } },
  { group: "Parcours", key: "fly", kind: "bool", def: true, label: "Compter Vol dans les CS à prévoir", hint: "Jusqu'à la 6e génération.",
    apply: (r, v) => { if (!v) r.flyHmUntilGen = 0; } },
  { group: "Note", key: "wrongCategory", kind: "bool", def: BASE.wrongCategory.on, label: "Limiter à C une attaque dans la mauvaise catégorie",
    hint: "Ses attaques de son type passent par sa stat faible (Krabboss en Gen 1 : Eau spéciale, 50 en Spécial, 130 en Attaque).",
    apply: (r, v) => { r.wrongCategory.on = v; } },
  { group: "Note", key: "movePoolStatMin", kind: "number", def: BASE.movePool.statMin, min: 0, max: 150, step: 5, label: "Stat minimale pour le choix d'attaques",
    hint: "Une attaque ne compte dans son choix d'attaques que si sa stat (Attaque ou Attaque Spéciale) atteint ce niveau.", apply: (r, v) => { r.movePool.statMin = v; } },
  { group: "Note", key: "movePoolGreat", kind: "number", def: BASE.movePool.great, min: 1, max: 10, step: 1, label: "Types d'attaques pour un très bon choix",
    hint: "Nombre de types d'attaques puissantes, bien utilisées et pratiques, pour un très bon choix d'attaques.", apply: (r, v) => { r.movePool.great = v; r.movePool.good = Math.min(r.movePool.good, v - 1); } },
  { group: "Combats contre les champions", key: "maxHitsToWin", kind: "number", def: BASE.maxHitsToWin, min: 1, max: 10, step: 1,
    label: "Coups maximum pour gagner un combat", hint: "Au-delà, le combat est trop long pour compter comme gagné.", apply: (r, v) => { r.maxHitsToWin = v; } },
  { group: "Combats contre les champions", key: "easyHits", kind: "number", def: BASE.easyHits, min: 1, max: 10, step: 1,
    label: "Coups maximum pour un combat « Facile »", hint: "Il doit mettre K.O. la plupart des Pokémon du champion en ce nombre de coups.", apply: (r, v) => { r.easyHits = v; } },
  { group: "Combats contre les champions", key: "gen1Crit", kind: "bool", def: true, label: "Coups critiques selon la Vitesse (Gen 1)", hint: "Dans les combats contre les champions.",
    apply: (r, v) => { r.gen1Crit = v; } },
  { group: "Combats contre les champions", key: "bossLevelEdge", kind: "number", def: BASE.bossLevelEdge, min: 0, max: 10, step: 1, label: "Niveaux d'avance sur les champions",
    hint: "Ton Pokémon a ce nombre de niveaux de plus que le meilleur Pokémon du champion.", apply: (r, v) => { r.bossLevelEdge = v; } },
  // Poids de chaque critère dans la note (1 = normal, 2 = compte double, 0 = ignoré).
  ...[["attack", "Poids de l'attaque"], ["speed", "Poids de la vitesse"], ["bulk", "Poids de la résistance"], ["weakness", "Poids des faiblesses"], ["moves", "Poids des attaques apprises"]].map(([k, label]) => ({
    key: `w_${k}`, kind: "number", def: BASE.weights[k], min: 0, max: 3, step: 0.5, group: "Poids dans la note",
    label, hint: "1 = normal, 2 = compte double, 0 = ignoré. Ça change l'équilibre entre les critères, pas le niveau des notes.", apply: (r, v) => { r.weights[k] = v; } })),
  ...[["casino", "Pénaliser les Pokémon du casino", "Il faut gagner beaucoup de jetons."],
      ["relevel", "Pénaliser un Pokémon à faire remonter", "Il arrive bien plus bas que ton équipe."],
      ["slowGrowth", "Pénaliser la courbe d'expérience lente", "Minidraco, Lokhlass…"],
      ["friendship", "Pénaliser l'évolution par bonheur", "Mentali, Noctali, Nostenfer…"],
      ["lateEvolution", "Pénaliser une forme finale tardive", "Dracolosse au niveau 55 : pas plus que B."]].map(([k, label, hint]) => ({
    key: `t_${k}`, kind: "bool", def: BASE.timeCosts[k], group: "Temps de jeu", label, hint, apply: (r, v) => { r.timeCosts[k] = v; } })),
  { key: "egg", kind: "bool", def: BASE.moveSources.egg, group: "Attaques et talents", label: "Compter les attaques par œuf", hint: "Pour ceux qui font de la reproduction.",
    apply: (r, v) => { r.moveSources.egg = v; } },
  { key: "tutor", kind: "bool", def: BASE.moveSources.tutor, group: "Attaques et talents", label: "Compter les attaques des tuteurs", hint: "Les professeurs d'attaques du jeu.",
    apply: (r, v) => { r.moveSources.tutor = v; } },
  { key: "hidden", kind: "bool", def: BASE.hiddenAbilities, group: "Attaques et talents", label: "Compter les talents cachés", hint: "Comme des talents normaux.",
    apply: (r, v) => { r.hiddenAbilities = v; } },
  { key: "trade", kind: "bool", def: BASE.solo.tradeEvolutions, group: "Solo", label: "Autoriser les évolutions par échange", hint: "Alakazam, Ectoplasma… (il faut une 2e console).",
    apply: (r, v) => { r.solo.tradeEvolutions = v; } },
  { key: "otherVersion", kind: "bool", def: BASE.solo.otherVersion, group: "Solo", label: "Autoriser les exclusifs de l'autre version", hint: "Par échange avec l'autre version.",
    apply: (r, v) => { r.solo.otherVersion = v; } },
  { key: "events", kind: "bool", def: BASE.solo.events, group: "Solo", label: "Autoriser les fabuleux d'événement", hint: "Manaphy, Darkrai, Celebi… (distribution, Pass ou autre jeu).",
    apply: (r, v) => { r.solo.events = v; } },
  { key: "easyMinWinners", kind: "number", def: BASE.easyMinWinners, min: 1, max: 6, step: 1, group: "Parcours", label: "Membres qui gagnent pour « Facile »",
    hint: "Contre un champion, au moins ce nombre de membres gagnent sans souci (moins si le champion a peu de Pokémon).", apply: (r, v) => { r.easyMinWinners = v; } },
  { key: "waitBeforeStone", kind: "bool", def: BASE.waitBeforeStone, group: "Parcours", label: "Attendre la bonne attaque avant une pierre",
    hint: "Pikachu attend Tonnerre (niveau 26) avant de devenir Raichu.", apply: (r, v) => { r.waitBeforeStone = v; } },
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

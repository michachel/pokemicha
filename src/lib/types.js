// Table des types, selon la génération du jeu choisi.

export const TYPE_FR = {
  normal: "Normal", fire: "Feu", water: "Eau", electric: "Électrik", grass: "Plante", ice: "Glace",
  fighting: "Combat", poison: "Poison", ground: "Sol", flying: "Vol", psychic: "Psy", bug: "Insecte",
  rock: "Roche", ghost: "Spectre", dragon: "Dragon", dark: "Ténèbres", steel: "Acier", fairy: "Fée",
};

export const TYPE_COLORS = {
  normal: "#9FA19F", fire: "#E62829", water: "#2980EF", electric: "#FAC000", grass: "#3FA129", ice: "#3DCEF3",
  fighting: "#FF8000", poison: "#9141CB", ground: "#915121", flying: "#81B9EF", psychic: "#EF4179", bug: "#91A119",
  rock: "#AFA981", ghost: "#704170", dragon: "#5060E1", dark: "#624D4E", steel: "#60A1B8", fairy: "#EF70EF",
};

const ORDER = ["normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
  "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"];

// Table moderne (Gen 6 et +) : attaquant -> défenseur -> multiplicateur (1 si absent).
const MODERN = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

function chartFor(gen) {
  const c = Object.fromEntries(Object.entries(MODERN).map(([k, v]) => [k, { ...v }]));
  if (gen <= 5) {
    // Avant la Gen 6 : Acier résiste à Spectre et Ténèbres, pas de type Fée.
    c.ghost.steel = 0.5;
    c.dark.steel = 0.5;
    delete c.fairy;
    for (const k in c) delete c[k].fairy;
  }
  if (gen === 1) {
    delete c.dark;
    delete c.steel;
    for (const k in c) { delete c[k].dark; delete c[k].steel; }
    c.ghost.psychic = 0; // le fameux bug de la Gen 1
    c.bug.poison = 2;
    c.poison.bug = 2;
    delete c.ice.fire;
  }
  return c;
}

const CHARTS = {};
export function typesOfGen(gen) {
  return ORDER.filter(t => (gen >= 6 || t !== "fairy") && (gen >= 2 || (t !== "dark" && t !== "steel")));
}

export function effectiveness(attack, defTypes, gen) {
  CHARTS[gen] ??= chartFor(gen);
  const row = CHARTS[gen][attack] || {};
  return defTypes.reduce((m, t) => m * (row[t] ?? 1), 1);
}

// Talents qui changent les faiblesses défensives (identifiant PokéAPI -> effet).
const ABILITY_EFFECTS = {
  10: { immune: ["electric"] }, // Absorb'volt
  11: { immune: ["water"] }, // Absorb'eau
  18: { immune: ["fire"] }, // Torche
  26: { immune: ["ground"] }, // Lévitation
  31: { immune: ["electric"], from: 5 }, // Paratonnerre (immunité dès la Gen 5)
  47: { half: ["fire", "ice"] }, // Isograisse
  78: { immune: ["electric"] }, // Motorisé
  85: { half: ["fire"] }, // Ignifugé
  87: { immune: ["water"], extra: { fire: 1.25 } }, // Peau Sèche
  111: { superHalf: true }, // Filtre
  116: { superHalf: true }, // Solide Roc
  114: { immune: ["water"], from: 5 }, // Lavabo
  157: { immune: ["grass"] }, // Herbivore
  25: { wonderGuard: true }, // Garde Mystik
  218: { extra: { fire: 2 } }, // Boule de Poils
  232: { superHalf: true }, // Prisme-Armure
  272: { half: ["ghost"] }, // Sel Purifiant
  273: { immune: ["fire"] }, // Corps Cuit
  297: { immune: ["ground"] }, // Géophage
};

export function defensiveMultiplier(attack, defTypes, gen, abilityId) {
  let m = effectiveness(attack, defTypes, gen);
  const a = ABILITY_EFFECTS[abilityId];
  if (!a || (a.from && gen < a.from)) return m;
  if (a.immune?.includes(attack)) return 0;
  if (a.wonderGuard) return m > 1 ? m : 0;
  if (a.half?.includes(attack)) m *= 0.5;
  if (a.extra?.[attack]) m *= a.extra[attack];
  if (a.superHalf && m > 1) m *= 0.75;
  return m;
}

// Avant la Gen 4, la catégorie (physique/spéciale) dépend du type de l'attaque.
const PHYSICAL_OLD = new Set(["normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel"]);
export function moveCategory(move, gen) {
  if (move.cls === 1) return "status";
  if (gen <= 3) return PHYSICAL_OLD.has(move.type) ? "physical" : "special";
  return move.cls === 2 ? "physical" : "special";
}

// ── Force de frappe ───────────────────────────────────────────────────────
// Sans tenir compte de l'adversaire : puissance × stat d'attaque utilisée (niveau 50, IV 31, sans EV)
// ÷ 100 × bonus de type × efficacité. Sert à comparer les attaques entre elles.
export const LEVEL = 50;
export const statAt50 = base => Math.floor(((2 * base + 31) * LEVEL) / 100) + 5;
export function strikeForce(power, attackBase, stab, eff) {
  return (power * statAt50(attackBase) / 100) * stab * eff;
}

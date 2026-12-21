import fs from "node:fs";
const RULES = JSON.parse(fs.readFileSync(new URL("../src/rules.json", import.meta.url)));
// Avancée dans l'aventure : nombre de badges nécessaires pour atteindre un lieu.
// 9 = après la Ligue, 10 = tout à la fin (16 badges, zones spéciales).
// Le niveau des Pokémon sauvages trompe (ex. Malosse dans HGSS : niveau bas mais Route 7, après la Ligue),
// d'où cette table faite à la main, région par région.

// Kanto en 1re génération et dans Rouge Feu / Vert Feuille.
const KANTO = {
  "pallet-town": 0, "kanto-route-1": 0, "viridian-city": 0, "kanto-route-22": 0, "kanto-route-2": 0,
  "viridian-forest": 0, "pewter-city": 0,
  "kanto-route-3": 1, "mt-moon": 1, "kanto-route-4": 1, "cerulean-city": 1, "kanto-route-24": 1, "kanto-route-25": 1,
  "kanto-route-5": 2, "kanto-route-6": 2, "vermilion-city": 2, "ss-anne": 2, "kanto-route-11": 2, "digletts-cave": 2,
  "kanto-route-9": 2, "kanto-route-10": 2, "rock-tunnel": 2, "kanto-pokecenter": 2,
  "kanto-route-8": 3, "kanto-route-7": 3, "celadon-city": 3, "kanto-underground-path": 3, "pokemon-tower": 3,
  "saffron-city": 4, "kanto-route-12": 4, "kanto-route-13": 4, "kanto-route-14": 4, "kanto-route-15": 4,
  "kanto-route-16": 4, "kanto-route-17": 4, "kanto-route-18": 4, "fuchsia-city": 4, "kanto-safari-zone": 4,
  "kanto-sea-route-19": 5, "kanto-sea-route-20": 5, "kanto-sea-route-21": 5, "seafoam-islands": 5,
  "cinnabar-island": 5, "pokemon-mansion": 5, "kanto-power-plant": 5,
  "kanto-route-23": 8, "kanto-victory-road-2": 8,
  "cerulean-cave": 9,
  // Îles Sevii (Rouge Feu / Vert Feuille) : les trois premières après Auguste, le reste après la Ligue.
  "one-island": 7, "kindle-road": 7, "treasure-beach": 7, "mt-ember": 7, "two-island": 7, "cape-brink": 7,
  "three-isle-port": 7, "bond-bridge": 7, "berry-forest": 7, "three-island": 7,
};
const KANTO_METHODS = { 2: 2, 3: 4, 4: 4, 5: 5 }; // Canne (Carmin), Super Canne (Parmanie), Méga Canne (Route 12), Surf

// Johto (Or, Argent, Cristal, HeartGold, SoulSilver). Kanto y est accessible après la Ligue.
const JOHTO = {
  "new-bark-town": 0, "johto-route-29": 0, "cherrygrove-city": 0, "johto-route-30": 0, "johto-route-31": 0,
  "johto-route-46": 0, "dark-cave": 0, "violet-city": 0, "sprout-tower": 0, "johto-pokemart": 0,
  "johto-route-32": 1, "ruins-of-alph": 1, "union-cave": 1, "johto-route-33": 1, "slowpoke-well": 1, "azalea-town": 1,
  "unknown-all-bugs": 1, "unknown-all-poliwag": 1, "unknown-all-rattata": 1,
  "ilex-forest": 2, "johto-route-34": 2, "goldenrod-city": 2,
  "johto-route-35": 3, "national-park": 3, "johto-route-36": 3, "johto-route-37": 3, "ecruteak-city": 3, "burned-tower": 3,
  "johto-route-38": 4, "johto-route-39": 4, "olivine-city": 4, "johto-sea-route-40": 4, "johto-sea-route-41": 4,
  "cianwood-city": 4, "whirl-islands": 4, "johto-route-42": 4, "mt-mortar": 4, "johto-route-43": 4, "lake-of-rage": 4,
  "kanto-route-27": 4, "tohjo-falls": 4, "roaming-johto": 4,
  "johto-route-47": 5, "johto-route-48": 5, "johto-safari-zone": 5, "safari-zone-gate": 5,
  "team-rocket-hq": 6,
  "johto-route-44": 7, "ice-path": 7, "blackthorn-city": 7, "dragons-den": 7, "johto-route-45": 7, "bell-tower": 7,
  "kanto-route-26": 8, "kanto-victory-road-1": 8,
  "mt-silver": 10, "cerulean-cave": 10, "sinjoh-ruins": 10, "embedded-tower": 9,
};
const JOHTO_METHODS = { 2: 1, 3: 4, 4: 9, 5: 4, 6: 3, 7: 2 }; // Canne, Super Canne, Méga Canne, Surf, Éclate-Roc, Coup d'Boule

// Lieu + façon de l'obtenir plus tard que le reste du lieu : la maison de l'échange de M. Mime (Route 2) est dans
// la partie sud-est de la Route 2, qu'on atteint par la Grotte Taupiqueur depuis Carmin (après 2 badges).
const KANTO_SPOTS = RULES.spots.kanto;
const kanto = { places: KANTO, methods: KANTO_METHODS, spots: KANTO_SPOTS, other: 9 };
// Sons de Hoenn / Sinnoh (carte d'extension de Lavanville) et essaims (HGSS) : après la Ligue.
const JOHTO_CONDITIONS = { "radio-hoenn": 9, "radio-sinnoh": 9, "swarm-yes": 9, "story-progress-zephyr-badge": 1 };
const johto = { places: JOHTO, methods: JOHTO_METHODS, conditions: JOHTO_CONDITIONS, other: 9 }; // lieux de Kanto : après la Ligue

// Badges qu'il faut avant de pouvoir avoir une pierre d'évolution (id d'objet → badges).
// Kanto : Pierre Lune au Mont Sélénite (après Pierre), les autres au Centre Commercial de Céladopole (après Major Bob).
// Johto : Pierre Soleil au Concours de capture (Parc Naturel, après 2 badges), les autres données au fil des appels
// des dresseurs du Pokématos, vers le milieu de l'aventure.
const KANTO_ITEMS = RULES.stoneBadges.kanto;
const JOHTO_ITEMS = RULES.stoneBadges.johto;
kanto.items = KANTO_ITEMS;
johto.items = JOHTO_ITEMS;
export const itemBadges = (gameId, itemId) => PROGRESS[gameId]?.items?.[itemId] ?? 0;

export const PROGRESS = {
  red: kanto, blue: kanto, yellow: kanto, firered: kanto, leafgreen: kanto,
  gold: johto, silver: johto, crystal: johto, heartgold: johto, soulsilver: johto,
};

// Badges nécessaires pour une rencontre (lieu + façon de la faire), ou null si on ne sait pas.
export function badgesFor(gameId, location, methodId, conditions = []) {
  const p = PROGRESS[gameId];
  if (!p || !location) return null;
  const place = p.places[location] ?? p.other;
  return Math.max(place, p.methods[methodId] ?? 0, p.spots?.[`${location}:${methodId}`] ?? 0, ...conditions.map(c => p.conditions?.[c] ?? 0));
}

// Rencontres qu'on ne compte pas pour dire « dès quand » : œufs de Primo (mot de passe calculé hors du jeu).
export const IGNORED_CONDITIONS = new Set(["other-correct-password"]);

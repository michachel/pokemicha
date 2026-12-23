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
// Coup d'Boule : 7 dans HGSS, 22 à 24 (arbres « bas », « normaux », « hauts ») dans Or/Argent/Cristal. CT au Bois aux Chênes.
const JOHTO_METHODS = { 2: 1, 3: 4, 4: 9, 5: 4, 6: 3, 7: 2, 22: 2, 23: 2, 24: 2 }; // Canne, Super Canne, Méga Canne, Surf, Éclate-Roc, Coup d'Boule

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
// Sinnoh (Diamant, Perle, Platine). Ordre DP : Pierrick, Flo, Mélina (Voilaroc), Lovis (Verchamps), Kiméra (Unionpolis),
// Charles, Gladys, Tanguy. Surf arrive vers le 5e badge, la Méga Canne seulement au Parc Combat (après la Ligue).
const SINNOH = {
  "twinleaf-town": 0, "sinnoh-route-201": 0, "lake-verity": 0, "verity-lakefront": 0, "sinnoh-route-202": 0, "sandgem-town": 0,
  "jubilife-city": 0, "sinnoh-route-203": 0, "oreburgh-gate": 0, "oreburgh-city": 0, "oreburgh-mine": 0, "sinnoh-route-204": 0,
  "sinnoh-pokemart": 0,
  "ravaged-path": 1, "floaroma-town": 1, "floaroma-meadow": 1, "valley-windworks": 1, "sinnoh-route-205": 1, "eterna-forest": 1,
  "eterna-city": 1, "sinnoh-route-211": 1, "mt-coronet": 1,
  "old-chateau": 2, "sinnoh-route-206": 2, "wayward-cave": 2, "sinnoh-route-207": 2, "sinnoh-route-208": 2, "hearthome-city": 2,
  "sinnoh-route-209": 2, "lost-tower": 2, "solaceon-town": 2, "solaceon-ruins": 2, "sinnoh-route-210": 2, "sinnoh-route-215": 2,
  "veilstone-city": 2,
  "sinnoh-route-214": 3, "ruin-maniac-cave": 3, "maniac-tunnel": 3, "valor-lakefront": 3, "lake-valor": 3, "sinnoh-route-213": 3,
  "pastoria-city": 3, "great-marsh": 3, "sinnoh-route-212": 3, "trophy-garden": 3,
  "celestic-town": 4,
  "sinnoh-route-218": 5, "canalave-city": 5, "iron-island": 5, "fuego-ironworks": 5, "sinnoh-route-219": 5,
  "sinnoh-sea-route-220": 5, "sinnoh-route-221": 5,
  "sinnoh-route-216": 6, "sinnoh-route-217": 6, "acuity-lakefront": 6, "lake-acuity": 6, "snowpoint-city": 6,
  "spear-pillar": 7, "distortion-world": 7, "sinnoh-route-222": 7, "sunyshore-city": 7,
  "sinnoh-sea-route-223": 8, "sinnoh-victory-road": 8, "sinnoh-pokemon-league": 8,
};
// Canne (Littorella), Super Canne (Route 209), Méga Canne (Parc Combat), Surf, case de Barpau (Surf), arbres à Miel (Floraville).
const SINNOH_METHODS = { 2: 0, 3: 2, 4: 9, 5: 5, 31: 5, 55: 1 };
// Poké Radar, essaims et Pokédex National : après la Ligue.
// Fossiles : creusés dans les Souterrains (Kit Explorateur à Vestigion, après 1 badge) ; ceux de Kanto (Ptéra, Amonita,
// Kabuto, Racinoz, Anorith…) n'apparaissent qu'après le Pokédex National.
const SINNOH_CONDITIONS = { "radar-on": 9, "swarm-yes": 9, "story-progress-national-dex": 9, "story-progress-hall-of-fame": 9,
  "item-skull-fossil": 1, "item-armor-fossil": 1, "item-old-amber": 9, "item-helix-fossil": 9, "item-dome-fossil": 9,
  "item-root-fossil": 9, "item-claw-fossil": 9 };
const sinnoh = { places: SINNOH, methods: SINNOH_METHODS, conditions: SINNOH_CONDITIONS, other: 9, items: {} };

export const itemBadges = (gameId, itemId) => PROGRESS[gameId]?.items?.[itemId] ?? 0;

export const PROGRESS = {
  red: kanto, blue: kanto, yellow: kanto, firered: kanto, leafgreen: kanto,
  gold: johto, silver: johto, crystal: johto, heartgold: johto, soulsilver: johto,
  diamond: sinnoh, pearl: sinnoh, platinum: sinnoh,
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
// Rencontres impossibles en solo : il faut une cartouche Game Boy Advance dans la console (Diamant/Perle/Platine),
// ou les Regi d'un autre jeu dans l'équipe (Regigigas).
export const BLOCKED_CONDITIONS = new Set(["slot2-ruby", "slot2-sapphire", "slot2-emerald", "slot2-firered", "slot2-leafgreen",
  "other-regirock-regice-registeel-in-party"]);

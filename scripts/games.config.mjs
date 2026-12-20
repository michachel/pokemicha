// Liste des jeux proposés et réglages propres à chacun.
// vg = version group PokéAPI ; versions = identifiants PokéAPI des versions incluses.
// breeding : la reproduction permet d'obtenir les pré-évolutions.
// tradeFree : les évolutions par échange se font sans échange (ex. Fil de Liaison dans Légendes Arceus).
// dexFallback : PokéAPI n'a pas de données de capture ; on part du Pokédex du jeu (approximatif).

const g = (id, name, versions, extra) => ({ id, name, versions, breeding: true, ...extra });
const pair = (a, b, common) => {
  const A = { ...a, ...common }, B = { ...b, ...common };
  A.counterpart = { id: B.id, name: B.name, versions: B.versions };
  B.counterpart = { id: A.id, name: A.name, versions: A.versions };
  return [A, B];
};

export const GAMES = [
  ...pair(g("red", "Rouge", ["red"], { color: "#E3350D", art: 6 }), g("blue", "Bleu", ["blue"], { color: "#3B5BDB", art: 9 }),
    { vg: 1, series: "Génération I", breeding: false }),
  g("yellow", "Jaune", ["yellow"], { vg: 2, series: "Génération I", breeding: false, color: "#F5C518", art: 25 }),
  ...pair(g("gold", "Or", ["gold"], { color: "#C9A227", art: 250 }), g("silver", "Argent", ["silver"], { color: "#A7B1BE", art: 249 }),
    { vg: 3, series: "Génération II" }),
  g("crystal", "Cristal", ["crystal"], { vg: 4, series: "Génération II", color: "#4FC3D9", art: 245 }),
  ...pair(g("ruby", "Rubis", ["ruby"], { color: "#C8102E", art: 383 }), g("sapphire", "Saphir", ["sapphire"], { color: "#1F4FB5", art: 382 }),
    { vg: 5, series: "Génération III" }),
  g("emerald", "Émeraude", ["emerald"], { vg: 6, series: "Génération III", color: "#159947", art: 384 }),
  ...pair(g("firered", "Rouge Feu", ["firered"], { color: "#E8531C", art: 6 }), g("leafgreen", "Vert Feuille", ["leafgreen"], { color: "#4CA64C", art: 3 }),
    { vg: 7, series: "Génération III" }),
  ...pair(g("diamond", "Diamant", ["diamond"], { color: "#5B8BD9", art: 483 }), g("pearl", "Perle", ["pearl"], { color: "#D98BB0", art: 484 }),
    { vg: 8, series: "Génération IV" }),
  g("platinum", "Platine", ["platinum"], { vg: 9, series: "Génération IV", color: "#8E8E9C", art: 487 }),
  ...pair(g("heartgold", "Or HeartGold", ["heartgold"], { color: "#D4A017", art: 250 }), g("soulsilver", "Argent SoulSilver", ["soulsilver"], { color: "#9AA5B4", art: 249 }),
    { vg: 10, series: "Génération IV" }),
  ...pair(g("black", "Noir", ["black"], { color: "#3A3A3A", art: 643 }), g("white", "Blanc", ["white"], { color: "#D8D8D8", art: 644 }),
    { vg: 11, series: "Génération V" }),
  ...pair(g("black-2", "Noir 2", ["black-2"], { color: "#2F3A4A", art: 646 }), g("white-2", "Blanc 2", ["white-2"], { color: "#E5E2DA", art: 646 }),
    { vg: 14, series: "Génération V" }),
  ...pair(g("x", "X", ["x"], { color: "#1E63C4", art: 716 }), g("y", "Y", ["y"], { color: "#D0213A", art: 717 }),
    { vg: 15, series: "Génération VI", megas: true }),
  ...pair(g("omega-ruby", "Rubis Oméga", ["omega-ruby"], { color: "#B3122E", art: 383 }), g("alpha-sapphire", "Saphir Alpha", ["alpha-sapphire"], { color: "#1F55B8", art: 382 }),
    { vg: 16, series: "Génération VI", megas: true }),
  ...pair(g("sun", "Soleil", ["sun"], { color: "#F29A1F", art: 791 }), g("moon", "Lune", ["moon"], { color: "#6A4FB3", art: 792 }),
    { vg: 17, series: "Génération VII", regionalSuffix: "alola", megas: true }),
  ...pair(g("ultra-sun", "Ultra-Soleil", ["ultra-sun"], { color: "#F26B1F", art: 800 }), g("ultra-moon", "Ultra-Lune", ["ultra-moon"], { color: "#4B3FA8", art: 800 }),
    { vg: 18, series: "Génération VII", regionalSuffix: "alola", megas: true }),
  ...pair(g("lets-go-pikachu", "Let's Go, Pikachu", ["lets-go-pikachu"], { color: "#F5C518", art: 25 }), g("lets-go-eevee", "Let's Go, Évoli", ["lets-go-eevee"], { color: "#B57A3E", art: 133 }),
    { vg: 19, series: "Génération VII", breeding: false, megas: true }),
  ...pair(g("sword", "Épée (+ DLC)", ["sword", "the-isle-of-armor-sword", "the-crown-tundra-sword"], { color: "#2A8CD8", art: 888 }),
    g("shield", "Bouclier (+ DLC)", ["shield", "the-isle-of-armor-shield", "the-crown-tundra-shield"], { color: "#D8325A", art: 889 }),
    { vg: 20, series: "Génération VIII", regionalSuffix: "galar" }),
  ...pair(g("brilliant-diamond", "Diamant Étincelant", ["diamond"], { color: "#4F8FE0", art: 483 }),
    g("shining-pearl", "Perle Scintillante", ["pearl"], { color: "#E08FB8", art: 484 }),
    // Pas de données de capture pour DÉPS : on reprend celles de Diamant/Perle.
    { vg: 23, series: "Génération VIII", approx: true }),
  g("legends-arceus", "Légendes Pokémon : Arceus", ["legends-arceus"], {
    vg: 24, series: "Génération VIII", breeding: false, tradeFree: true, dexFallback: true, regionalSuffix: "hisui", color: "#C9B27C", art: 493,
  }),
  ...pair(g("scarlet", "Écarlate", ["scarlet"], { color: "#D93A2B", art: 1007 }), g("violet", "Violet", ["violet"], { color: "#7A3FB8", art: 1008 }),
    { vg: 25, series: "Génération IX", dexFallback: true, regionalSuffix: "paldea", dexes: [31, 32, 33] }),
  g("legends-za", "Légendes Pokémon : Z-A", ["legends-za"], {
    vg: 30, series: "Génération IX", breeding: false, dexFallback: true, megas: true, megaVgs: [31], color: "#2FB89A", art: 716, dexes: [34],
  }),
];

const KANTO = [[1, 4, 7]];
const JOHTO = [[152, 155, 158]];
const HOENN = [[252, 255, 258]];
const SINNOH = [[387, 390, 393]];
const UNOVA = [[495, 498, 501]];
const ALOLA = [[722, 725, 728]];

const SCARLET_ONLY = [246, 247, 248, 425, 426, 434, 435, 633, 634, 635, 690, 691, 765, 874, 936, 207, 472,
  984, 985, 986, 987, 988, 989, 1005, 1007, 1009, 1020, 1021];
const VIOLET_ONLY = [371, 372, 373, 316, 317, 200, 429, 198, 430, 885, 886, 887, 766, 875, 937, 692, 693,
  990, 991, 992, 993, 994, 995, 1006, 1008, 1010, 1022, 1023];

// starters : groupes de Pokémon de départ dont on ne peut en choisir qu'un.
// add : Pokémon obtenables que les données PokéAPI oublient. exclude : exclusifs de l'autre version (jeux sans données).
export const SUPPLEMENTS = {
  red: { starters: KANTO }, blue: { starters: KANTO }, firered: { starters: KANTO }, leafgreen: { starters: KANTO },
  gold: { starters: JOHTO }, silver: { starters: JOHTO }, crystal: { starters: JOHTO },
  heartgold: { starters: JOHTO }, soulsilver: { starters: JOHTO },
  ruby: { starters: HOENN }, sapphire: { starters: HOENN }, emerald: { starters: HOENN },
  "omega-ruby": { starters: HOENN }, "alpha-sapphire": { starters: HOENN },
  diamond: { starters: SINNOH }, pearl: { starters: SINNOH }, platinum: { starters: SINNOH },
  "brilliant-diamond": { starters: SINNOH }, "shining-pearl": { starters: SINNOH },
  black: { starters: UNOVA }, white: { starters: UNOVA },
  "black-2": { starters: UNOVA }, "white-2": { starters: UNOVA },
  x: { starters: [[650, 653, 656], ...KANTO] }, y: { starters: [[650, 653, 656], ...KANTO] },
  sun: { starters: ALOLA }, moon: { starters: ALOLA }, "ultra-sun": { starters: ALOLA }, "ultra-moon": { starters: ALOLA },
  sword: { starters: [[810, 813, 816]] }, shield: { starters: [[810, 813, 816]] },
  "legends-arceus": { starters: [[722, 155, 501]] },
  scarlet: { starters: [[906, 909, 912]], exclude: VIOLET_ONLY },
  violet: { starters: [[906, 909, 912]], exclude: SCARLET_ONLY },
  "legends-za": { starters: [[152, 498, 158]] },
};

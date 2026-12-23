// Équipes des champions d'arène, du Conseil des 4 et du Maître, lues dans le code des jeux
// reconstitué par les projets pret (github.com/pret). Gen 1 à 4 pour l'instant.
import fs from "node:fs";
import path from "node:path";

const RAW = "https://raw.githubusercontent.com/pret/";
const SOURCES = {
  red: "pokered/master/data/trainers/parties.asm",
  yellow: "pokeyellow/master/data/trainers/parties.asm",
  gold: "pokegold/master/data/trainers/parties.asm",
  crystal: "pokecrystal/master/data/trainers/parties.asm",
  ruby: "pokeruby/master/src/data/trainer_parties.h",
  ruby_trainers: "pokeruby/master/src/data/trainers_en.h",
  emerald: "pokeemerald/master/src/data/trainer_parties.h",
  emerald_trainers: "pokeemerald/master/src/data/trainers.h",
  firered: "pokefirered/master/src/data/trainer_parties.h",
  firered_trainers: "pokefirered/master/src/data/trainers.h",
};
const PT = n => `pokeplatinum/main/res/trainers/data/${n}.json`;
const HGSS = "pokeheartgold/master/files/poketool/trainer/trainers.json";
// Diamant/Perle : pas de données d'équipes dans pokediamond. On lit la liste des dresseurs du jeu archivée
// depuis l'ancien site Ultimate Pokémon Center (équipes, niveaux et attaques).
const DP_URL = "https://raw.githubusercontent.com/Kocal/ultimate-pokemon-center-archive/master/docs/content/pokemon-diamond-and-pearl-trainers.html";

async function source(cache, key, rel) {
  const file = path.join(cache, key.replace(/\//g, "_"));
  if (!fs.existsSync(file)) {
    fs.mkdirSync(cache, { recursive: true });
    const res = await fetch(rel.startsWith("https://") ? rel : RAW + rel);
    if (!res.ok) throw new Error(`Téléchargement impossible : ${rel} (${res.status})`);
    fs.writeFileSync(file, await res.text());
  }
  return fs.readFileSync(file, "utf8");
}

// ── Gen 1 : "db $FF, niveau, ESPÈCE, niveau, ESPÈCE, 0" ou "db niveau, ESPÈCE, ESPÈCE, 0"
function gen1Parties(text, label) {
  const start = text.indexOf(`\n${label}:`);
  if (start < 0) throw new Error(`Introuvable : ${label}`);
  const lines = text.slice(start + label.length + 2).split("\n");
  const parties = [];
  for (const line of lines) {
    if (/^\w+:/.test(line)) break;
    const m = line.match(/^\s*db\s+(.*)$/);
    if (!m) continue;
    const parts = m[1].split(";")[0].split(",").map(x => x.trim()).filter(Boolean);
    const team = [];
    if (parts[0] === "$FF") {
      for (let i = 1; i + 1 < parts.length; i += 2) team.push({ level: Number(parts[i]), species: parts[i + 1] });
    } else {
      const level = Number(parts[0]);
      for (const sp of parts.slice(1)) if (sp !== "0") team.push({ level, species: sp });
    }
    parties.push(team);
  }
  return parties;
}

// ── Gen 2 : groupes "XxxGroup:" puis 'db "NOM@", TRAINERTYPE_...' et lignes "db niveau, ESPÈCE[, objet][, attaques]"
function gen2Parties(text, group) {
  const start = text.indexOf(`\n${group}:`);
  if (start < 0) throw new Error(`Introuvable : ${group}`);
  const lines = text.slice(start + group.length + 2).split("\n");
  const parties = [];
  let current = null, type = "";
  for (const line of lines) {
    if (/^\w+Group:/.test(line)) break;
    const head = line.match(/db\s+"[^"]*",\s*(TRAINERTYPE_\w+)/);
    if (head) { current = []; type = head[1]; continue; }
    if (/db\s+-1/.test(line)) { if (current) parties.push(current); current = null; continue; }
    const m = line.match(/^\s*db\s+(\d+),\s*(.*)$/);
    if (!m || !current) continue;
    const rest = m[2].split(";")[0].split(",").map(x => x.trim()).filter(Boolean);
    const species = rest[0];
    let moves = [];
    if (type.includes("MOVES")) moves = rest.slice(type.includes("ITEM") ? 2 : 1).filter(x => x !== "NO_MOVE");
    current.push({ level: Number(m[1]), species, moves });
  }
  return parties;
}

// ── Gen 3 (C) : trainers.h relie TRAINER_X à sParty_Y / gTrainerParty_Y ; trainer_parties.h donne les équipes.
function gen3Party(partiesText, trainersText, trainerConst) {
  const idx = trainersText.indexOf(`[${trainerConst}] =`);
  if (idx < 0) throw new Error(`Introuvable : ${trainerConst}`);
  const block = trainersText.slice(idx, trainersText.indexOf("\n    },", idx));
  const sym = block.match(/((?:sParty|gTrainerParty)_\w+)/)[1];
  const pStart = partiesText.indexOf(`${sym}[] =`);
  if (pStart < 0) throw new Error(`Introuvable : ${sym}`);
  const body = partiesText.slice(pStart, partiesText.indexOf("};", pStart));
  const mons = body.split(/\n\s*\{\s*\n/).slice(1);
  return mons.map(mon => ({
    level: Number(mon.match(/\.(?:lvl|level)\s*=\s*(\d+)/)[1]),
    species: mon.match(/\.species\s*=\s*SPECIES_(\w+)/)[1],
    moves: (mon.match(/\.moves\s*=\s*\{([^}]*)\}/)?.[1] || "").split(",").map(x => x.trim().replace(/^MOVE_/, ""))
      .filter(x => x && x !== "NONE"),
  }));
}

function ptParty(json) {
  const data = JSON.parse(json);
  return data.party.map(m => ({
    level: m.level,
    species: m.species.replace(/^SPECIES_/, ""),
    moves: (m.moves || []).map(x => x.replace(/^MOVE_/, "")).filter(x => x && x !== "NONE"),
  }));
}

function hgssParty(trainers, id) {
  return trainers[id].party.map(m => ({
    level: m.level,
    species: m.species.replace(/^SPECIES_/, ""),
    moves: (m.moves || []).map(x => x.replace(/^MOVE_/, "")).filter(x => x && x !== "NONE"),
  }));
}

// « Leader Roark [[1]] L12 GEODUDE [50] (Stealth Rock, Rock Throw); L12 ONIX [50] (...) Potion »
function dpParty(htmlText, title) {
  const text = htmlText.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ");
  const i = text.indexOf(`${title} [[`);
  if (i < 0) throw new Error(`Introuvable : ${title}`);
  const chunk = text.slice(i, i + 1500);
  const team = [];
  const re = /L(\d+) ([A-Z][A-Z.'\- ♀♂]*?) \[\d+\](?: @ [^(]*?)? \(([^)]*)\)/g;
  let m, last = -1;
  while ((m = re.exec(chunk))) {
    if (last >= 0 && chunk.slice(last, m.index).replace(/[;\s]/g, "") !== "") break;
    team.push({ level: Number(m[1]), species: m[2].trim(), moves: m[3].split(",").map(x => x.trim()).filter(Boolean) });
    last = re.lastIndex;
  }
  if (!team.length) throw new Error(`Équipe vide : ${title}`);
  return team;
}

// ── Configuration par jeu ────────────────────────────────────────────────
const G = "Champion d'arène", E4 = "Conseil des 4", CH = "Maître", POST = "Après la Ligue";
const KANTO_GEN1 = [
  ["Pierre", G, "BrockData", 0], ["Ondine", G, "MistyData", 0], ["Major Bob", G, "LtSurgeData", 0],
  ["Erika", G, "ErikaData", 0], ["Koga", G, "KogaData", 0], ["Morgane", G, "SabrinaData", 0],
  ["Auguste", G, "BlaineData", 0], ["Giovanni", G, "GiovanniData", 2],
  ["Olga", E4, "LoreleiData", 0], ["Aldo", E4, "BrunoData", 0], ["Agatha", E4, "AgathaData", 0], ["Peter", E4, "LanceData", 0],
];
const RIVAL_RB = [["Si tu as choisi Salamèche", 0], ["Si tu as choisi Carapuce", 1], ["Si tu as choisi Bulbizarre", 2]];
const RIVAL_Y = [["Variante 1 (Voltali)", 0], ["Variante 2 (Pyroli)", 1], ["Variante 3 (Aquali)", 2]];

const JOHTO = [
  ["Albert", G, "FalknerGroup"], ["Hector", G, "BugsyGroup"], ["Blanche", G, "WhitneyGroup"], ["Mortimer", G, "MortyGroup"],
  ["Chuck", G, "ChuckGroup"], ["Jasmine", G, "JasmineGroup"], ["Frédo", G, "PryceGroup"], ["Sandra", G, "ClairGroup"],
  ["Clément", E4, "WillGroup"], ["Koga", E4, "KogaGroup"], ["Aldo", E4, "BrunoGroup"], ["Marion", E4, "KarenGroup"],
  ["Peter", CH, "ChampionGroup"],
  ["Major Bob", POST, "LtSurgeGroup"], ["Morgane", POST, "SabrinaGroup"], ["Erika", POST, "ErikaGroup"], ["Ondine", POST, "MistyGroup"],
  ["Jeannine", POST, "JanineGroup"], ["Pierre", POST, "BrockGroup"], ["Auguste", POST, "BlaineGroup"], ["Blue", POST, "BlueGroup"],
  ["Red", POST, "RedGroup"],
];

const HOENN_RS = [
  ["Roxanne", G, "TRAINER_ROXANNE"], ["Bastien", G, "TRAINER_BRAWLY"], ["Voltère", G, "TRAINER_WATTSON"],
  ["Adriane", G, "TRAINER_FLANNERY"], ["Norman", G, "TRAINER_NORMAN"], ["Alizée", G, "TRAINER_WINONA"],
  ["Lévy & Tatia", G, "TRAINER_TATE_AND_LIZA"], ["Marc", G, "TRAINER_WALLACE"],
  ["Damien", E4, "TRAINER_SIDNEY"], ["Spectra", E4, "TRAINER_PHOEBE"], ["Glacia", E4, "TRAINER_GLACIA"], ["Aragon", E4, "TRAINER_DRAKE"],
  ["Pierre Rochard", CH, "TRAINER_STEVEN"],
];
const HOENN_E = [
  ["Roxanne", G, "TRAINER_ROXANNE_1"], ["Bastien", G, "TRAINER_BRAWLY_1"], ["Voltère", G, "TRAINER_WATTSON_1"],
  ["Adriane", G, "TRAINER_FLANNERY_1"], ["Norman", G, "TRAINER_NORMAN_1"], ["Alizée", G, "TRAINER_WINONA_1"],
  ["Lévy & Tatia", G, "TRAINER_TATE_AND_LIZA_1"], ["Juan", G, "TRAINER_JUAN_1"],
  ["Damien", E4, "TRAINER_SIDNEY"], ["Spectra", E4, "TRAINER_PHOEBE"], ["Glacia", E4, "TRAINER_GLACIA"], ["Aragon", E4, "TRAINER_DRAKE"],
  ["Marc", CH, "TRAINER_WALLACE"], ["Pierre Rochard", POST, "TRAINER_STEVEN"],
];
const KANTO_FRLG = [
  ["Pierre", G, "TRAINER_LEADER_BROCK"], ["Ondine", G, "TRAINER_LEADER_MISTY"], ["Major Bob", G, "TRAINER_LEADER_LT_SURGE"],
  ["Erika", G, "TRAINER_LEADER_ERIKA"], ["Koga", G, "TRAINER_LEADER_KOGA"], ["Morgane", G, "TRAINER_LEADER_SABRINA"],
  ["Auguste", G, "TRAINER_LEADER_BLAINE"], ["Giovanni", G, "TRAINER_LEADER_GIOVANNI"],
  ["Olga", E4, "TRAINER_ELITE_FOUR_LORELEI"], ["Aldo", E4, "TRAINER_ELITE_FOUR_BRUNO"], ["Agatha", E4, "TRAINER_ELITE_FOUR_AGATHA"],
  ["Peter", E4, "TRAINER_ELITE_FOUR_LANCE"],
];
// Le rival prend le starter qui bat le tien : FIRST_SQUIRTLE = il a Carapuce, donc tu as choisi Salamèche.
const RIVAL_FRLG = [["Si tu as choisi Salamèche", "TRAINER_CHAMPION_FIRST_SQUIRTLE"], ["Si tu as choisi Carapuce", "TRAINER_CHAMPION_FIRST_BULBASAUR"],
  ["Si tu as choisi Bulbizarre", "TRAINER_CHAMPION_FIRST_CHARMANDER"]];
const SINNOH_PT = [
  ["Pierrick", G, "leader_roark"], ["Flo", G, "leader_gardenia"], ["Kiméra", G, "leader_fantina"], ["Mélina", G, "leader_maylene"],
  ["Lovis", G, "leader_wake"], ["Charles", G, "leader_byron"], ["Gladys", G, "leader_candice"], ["Tanguy", G, "leader_volkner"],
  ["Aaron", E4, "elite_four_aaron"], ["Terry", E4, "elite_four_bertha"], ["Adrien", E4, "elite_four_flint"], ["Lucio", E4, "elite_four_lucian"],
  ["Cynthia", CH, "champion_cynthia"],
];

const SINNOH_DP = [
  ["Pierrick", G, "Leader Roark"], ["Flo", G, "Leader Gardenia"], ["Mélina", G, "Leader Maylene"], ["Lovis", G, "Leader Wake"],
  ["Kiméra", G, "Leader Fantina"], ["Charles", G, "Leader Byron"], ["Gladys", G, "Leader Candice"], ["Tanguy", G, "Leader Volkner"],
  ["Aaron", E4, "Elite Four Aaron"], ["Terry", E4, "Elite Four Bertha"], ["Adrien", E4, "Elite Four Flint"], ["Lucio", E4, "Elite Four Lucian"],
  ["Cynthia", CH, "Champion Cynthia"],
];
const JOHTO_HGSS = [
  ["Albert", G, 20], ["Hector", G, 21], ["Blanche", G, 30], ["Mortimer", G, 31], ["Chuck", G, 34], ["Jasmine", G, 33],
  ["Frédo", G, 32], ["Sandra", G, 35],
  ["Clément", E4, 245], ["Koga", E4, 247], ["Aldo", E4, 418], ["Marion", E4, 246], ["Peter", CH, 244],
  ["Major Bob", POST, 255], ["Morgane", POST, 258], ["Erika", POST, 256], ["Ondine", POST, 254], ["Jeannine", POST, 257],
  ["Pierre", POST, 253], ["Auguste", POST, 259], ["Blue", POST, 261], ["Red", POST, 260],
];

export async function loadBosses(gameId, cache) {
  const S = k => source(cache, k, SOURCES[k]);
  const out = [];
  const push = (name, role, team, note) => out.push({ name, role, team, ...(note ? { note } : {}) });
  if (["red", "blue", "yellow"].includes(gameId)) {
    const text = await S(gameId === "yellow" ? "yellow" : "red");
    for (const [name, role, label, i] of KANTO_GEN1) push(name, role, gen1Parties(text, label)[i]);
    const variants = gameId === "yellow" ? RIVAL_Y : RIVAL_RB;
    for (const [note, i] of variants) push("Blue (ton rival)", CH, gen1Parties(text, "Rival3Data")[i], note);
  } else if (["gold", "silver", "crystal"].includes(gameId)) {
    const text = await S(gameId === "crystal" ? "crystal" : "gold");
    for (const [name, role, group] of JOHTO) push(name, role, gen2Parties(text, group)[0]);
  } else if (["ruby", "sapphire", "emerald", "firered", "leafgreen"].includes(gameId)) {
    const key = gameId === "emerald" ? "emerald" : ["firered", "leafgreen"].includes(gameId) ? "firered" : "ruby";
    const parties = await S(key), trainers = await S(`${key}_trainers`);
    const list = key === "emerald" ? HOENN_E : key === "ruby" ? HOENN_RS : KANTO_FRLG;
    for (const [name, role, c] of list) push(name, role, gen3Party(parties, trainers, c));
    if (key === "firered") for (const [note, c] of RIVAL_FRLG) push("Blue (ton rival)", CH, gen3Party(parties, trainers, c), note);
  } else if (gameId === "platinum") {
    for (const [name, role, file] of SINNOH_PT) push(name, role, ptParty(await source(cache, `pt_${file}.json`, PT(file))));
  } else if (["diamond", "pearl"].includes(gameId)) {
    const html = await source(cache, "dp_trainers.html", DP_URL);
    for (const [name, role, title] of SINNOH_DP) push(name, role, dpParty(html, title));
  } else if (["heartgold", "soulsilver"].includes(gameId)) {
    const trainers = JSON.parse(await source(cache, "hgss_trainers.json", HGSS)).trainers;
    for (const [name, role, id] of JOHTO_HGSS) push(name, role, hgssParty(trainers, id));
  }
  return out;
}

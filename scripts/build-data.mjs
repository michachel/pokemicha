// Génère les données statiques du site à partir des CSV officiels de PokéAPI.
// Usage : node scripts/build-data.mjs
// Les CSV sont téléchargés une fois dans .cache/pokeapi-csv puis réutilisés.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GAMES, SUPPLEMENTS } from "./games.config.mjs";
import { loadBosses } from "./bosses.mjs";
import { badgesFor, PROGRESS, IGNORED_CONDITIONS, BLOCKED_CONDITIONS, itemBadges } from "./progress.mjs";
import { TM_BADGES } from "./tm-progress.mjs";
const CASINO_PLACES = new Set(["celadon-city", "goldenrod-city"]);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache", "pokeapi-csv");
const OUT = path.join(ROOT, "public", "data");
const CSV_BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";
const FR = 5;
const EN = 9;

const FILES = [
  "pokemon_species", "pokemon_species_names", "pokemon", "pokemon_types", "pokemon_types_past",
  "pokemon_forms", "machines", "pokemon_dex_numbers", "pokedex_version_groups", "versions", "version_groups",
  "version_group_regions", "encounters", "encounter_slots", "encounter_condition_value_map", "encounter_condition_values", "pokemon_evolution", "moves", "move_names", "move_flag_map",
  "pokemon_moves", "abilities", "ability_names", "pokemon_abilities", "locations", "location_areas",
  "location_names", "items", "item_names", "pokemon_stats", "pokemon_stats_past", "pokemon_egg_groups", "move_changelog", "pokemon_form_names",
];

// ── CSV ────────────────────────────────────────────────────────────────────
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

async function load(name) {
  const file = path.join(CACHE, `${name}.csv`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const res = await fetch(CSV_BASE + name + ".csv");
    if (!res.ok) throw new Error(`Téléchargement impossible : ${name} (${res.status})`);
    fs.writeFileSync(file, await res.text());
  }
  return parseCSV(fs.readFileSync(file, "utf8"));
}

const num = v => (v === "" ? null : Number(v));
const groupBy = (arr, key) => {
  const m = new Map();
  for (const x of arr) {
    const k = typeof key === "function" ? key(x) : x[key];
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
};
function namesIn(rows, idKey, lang = FR) {
  const fr = new Map(), en = new Map();
  for (const r of rows) {
    const l = Number(r.local_language_id);
    if (l === lang) fr.set(Number(r[idKey]), r.name);
    else if (l === EN) en.set(Number(r[idKey]), r.name);
  }
  return id => fr.get(id) ?? en.get(id) ?? null;
}

// ── Main ───────────────────────────────────────────────────────────────────
const T = {};
for (const f of FILES) T[f] = await load(f);
console.log("CSV chargés.");

const TYPE_IDS = [null, "normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel",
  "fire", "water", "grass", "electric", "psychic", "ice", "dragon", "dark", "fairy"];

const vgById = new Map(T.version_groups.map(v => [Number(v.id), { ...v, id: Number(v.id), gen: Number(v.generation_id), order: Number(v.order) }]));
const versionById = new Map(T.versions.map(v => [Number(v.id), { id: Number(v.id), vg: Number(v.version_group_id), identifier: v.identifier }]));
const versionByIdent = new Map([...versionById.values()].map(v => [v.identifier, v]));
const vgRegions = groupBy(T.version_group_regions, r => Number(r.version_group_id));
const locRegion = new Map(T.locations.map(l => [Number(l.id), num(l.region_id)]));
const areaLoc = new Map(T.location_areas.map(a => [Number(a.id), Number(a.location_id)]));
const locName = namesIn(T.location_names, "location_id");
const machinesByVg = groupBy(T.machines, r => Number(r.version_group_id));
const itemIdent = new Map(T.items.map(i => [Number(i.id), i.identifier]));
const locIdent = new Map(T.locations.map(l => [Number(l.id), l.identifier]));
const itemName = namesIn(T.item_names, "item_id");
const speciesName = namesIn(T.pokemon_species_names, "pokemon_species_id");
const moveName = namesIn(T.move_names, "move_id");
const abilityName = namesIn(T.ability_names, "ability_id");

const species = new Map(T.pokemon_species.map(s => [Number(s.id), {
  id: Number(s.id), identifier: s.identifier, gen: Number(s.generation_id),
  from: num(s.evolves_from_species_id), legendary: s.is_legendary === "1", mythical: s.is_mythical === "1",
  baby: s.is_baby === "1", slowGrowth: s.growth_rate_id === "1",
}]));
const noEggs = new Set(T.pokemon_egg_groups.filter(e => e.egg_group_id === "15").map(e => Number(e.species_id)));

const pokemon = new Map(T.pokemon.map(p => [Number(p.id), {
  id: Number(p.id), identifier: p.identifier, species: Number(p.species_id), isDefault: p.is_default === "1",
}]));
const formToPokemon = new Map(T.pokemon_forms.map(f => [Number(f.id), Number(f.pokemon_id)]));
const formIntro = new Map(); // pokemon id -> version group introduced
for (const f of T.pokemon_forms) {
  const pid = Number(f.pokemon_id);
  if (!formIntro.has(pid)) formIntro.set(pid, Number(f.introduced_in_version_group_id));
}
// Méga-Évolutions (et Primo-Résurgences) : pokemon id -> { intro, nameFr }
const megaForms = new Map();
const formNameFr = new Map(T.pokemon_form_names.filter(r => r.local_language_id === "5").map(r => [Number(r.pokemon_form_id), r.pokemon_name]));
for (const f of T.pokemon_forms) {
  if (f.is_mega === "1" || f.form_identifier === "primal") {
    megaForms.set(Number(f.pokemon_id), { intro: Number(f.introduced_in_version_group_id), name: formNameFr.get(Number(f.id)) });
  }
}
const REGIONAL = ["alola", "galar", "hisui", "paldea"];
const suffixOf = p => REGIONAL.find(r => p.identifier.endsWith("-" + r) || p.identifier.includes("-" + r + "-")) ?? null;
const pokemonBySpecies = groupBy([...pokemon.values()], "species");
// Variantes utiles pour composer une équipe : forme par défaut + formes régionales.
function variantsOf(speciesId, vgOrder) {
  return (pokemonBySpecies.get(speciesId) || []).filter(p => {
    if (p.isDefault) return true;
    if (!suffixOf(p) || /totem|gmax|mega/.test(p.identifier)) return false;
    const intro = vgById.get(formIntro.get(p.id));
    return intro && intro.order <= vgOrder;
  });
}
function variantWithSuffix(speciesId, suffix, vgOrder) {
  const vs = variantsOf(speciesId, vgOrder);
  return (suffix && vs.find(p => suffixOf(p) === suffix)) || vs.find(p => p.isDefault);
}

const typesNow = groupBy(T.pokemon_types, r => Number(r.pokemon_id));
const typesPast = groupBy(T.pokemon_types_past, r => Number(r.pokemon_id));
function typesFor(pid, gen) {
  const past = (typesPast.get(pid) || []).filter(r => Number(r.generation_id) >= gen);
  let rows = typesNow.get(pid) || [];
  if (past.length) {
    const g = Math.min(...past.map(r => Number(r.generation_id)));
    rows = past.filter(r => Number(r.generation_id) === g);
  }
  return rows.sort((a, b) => a.slot - b.slot).map(r => TYPE_IDS[Number(r.type_id)]);
}
const statsBy = groupBy(T.pokemon_stats, r => Number(r.pokemon_id));
// Statistiques de base telles qu'elles étaient dans la génération du jeu (pokemon_stats_past : generation_id = dernière
// génération où la valeur s'appliquait). En Gen 1, la stat Spécial unique (stat 9) sert d'Attaque Spé. et de Défense Spé.
const statsPast = groupBy(T.pokemon_stats_past, r => Number(r.pokemon_id));
const statsFor = (pid, gen = 99) => {
  const out = (statsBy.get(pid) || []).sort((a, b) => a.stat_id - b.stat_id).map(r => Number(r.base_stat));
  const past = (statsPast.get(pid) || []).filter(r => Number(r.generation_id) >= gen);
  for (const statId of new Set(past.map(r => Number(r.stat_id)))) {
    const rows = past.filter(r => Number(r.stat_id) === statId);
    const g = Math.min(...rows.map(r => Number(r.generation_id)));
    const v = Number(rows.find(r => Number(r.generation_id) === g).base_stat);
    if (statId === 9) { out[3] = v; out[4] = v; } else out[statId - 1] = v;
  }
  return out;
};
const abilityGen = new Map(T.abilities.map(a => [Number(a.id), Number(a.generation_id)]));
const abilitiesBy = groupBy(T.pokemon_abilities, r => Number(r.pokemon_id));

const evoRows = T.pokemon_evolution.map(e => ({
  evolved: Number(e.evolved_species_id), trigger: Number(e.evolution_trigger_id), vg: Number(e.version_group_id),
  item: num(e.trigger_item_id), level: num(e.minimum_level), location: num(e.location_id), held: num(e.held_item_id),
  time: e.time_of_day, knownMove: num(e.known_move_id), happiness: num(e.minimum_happiness),
  beauty: num(e.minimum_beauty), affection: num(e.minimum_affection), multiplayer: e.needs_multiplayer === "1",
  tradeSpecies: num(e.trade_species_id), reqForm: num(e.required_pokemon_form_id), evoForm: num(e.evolved_pokemon_form_id),
  rain: e.needs_overworld_rain === "1", upsideDown: e.turn_upside_down === "1", partySpecies: num(e.party_species_id),
  knownMoveType: num(e.known_move_type_id), stats: num(e.relative_physical_stats),
}));
const evoByTarget = groupBy(evoRows, "evolved");

const SIDE_VGS = new Set([19, 24, 30, 31]);
const TIME_FR = { day: "le jour", night: "la nuit", dusk: "au crépuscule", "full-moon": "pleine lune" };
function evoText(e) {
  const parts = [];
  if (e.trigger === 2) parts.push("Échange");
  if (e.trigger === 3 && e.item) parts.push(itemName(e.item));
  if (e.level) parts.push(`Niv. ${e.level}`);
  if (e.happiness) parts.push("Bonheur");
  if (e.affection) parts.push("Affection");
  if (e.beauty) parts.push("Beauté");
  if (e.held) parts.push(`en tenant ${itemName(e.held)}`);
  if (e.knownMove) parts.push(`en connaissant ${moveName(e.knownMove)}`);
  if (e.knownMoveType) parts.push(`avec une capacité de type ${TYPE_IDS[e.knownMoveType]}`);
  if (e.location) parts.push(`à ${locName(e.location)}`);
  if (e.time && TIME_FR[e.time]) parts.push(TIME_FR[e.time]);
  if (e.partySpecies) parts.push(`avec ${speciesName(e.partySpecies)} dans l'équipe`);
  if (e.tradeSpecies) parts.push(`contre ${speciesName(e.tradeSpecies)}`);
  if (e.rain) parts.push("sous la pluie");
  if (e.upsideDown) parts.push("console à l'envers");
  if (e.stats === 1) parts.push("Atq > Déf");
  if (e.stats === -1) parts.push("Atq < Déf");
  if (e.stats === 0) parts.push("Atq = Déf");
  if (e.trigger === 4) parts.push("Place libre dans l'équipe");
  if (!parts.length) parts.push(e.trigger === 1 ? "Montée de niveau" : "Condition spéciale");
  return parts.join(", ");
}

const encounterSlots = new Map(T.encounter_slots.map(s => [Number(s.id), Number(s.encounter_method_id)]));
const conditionIdent = new Map(T.encounter_condition_values.map(c => [Number(c.id), c.identifier]));
const encounterConditions = new Map();
for (const r of T.encounter_condition_value_map) {
  const id = Number(r.encounter_id);
  if (!encounterConditions.has(id)) encounterConditions.set(id, []);
  encounterConditions.get(id).push(conditionIdent.get(Number(r.encounter_condition_value_id)));
}
const encountersByVersion = groupBy(T.encounters, r => Number(r.version_id));
const METHOD_FR = {
  1: "Herbes", 2: "Canne", 3: "Super Canne", 4: "Méga Canne", 5: "Surf", 6: "Éclate-Roc", 7: "Coup d'Boule", 22: "Coup d'Boule", 23: "Coup d'Boule", 24: "Coup d'Boule",
  18: "Cadeau", 19: "Œuf offert", 20: "Rencontre fixe", 36: "Échange PNJ", 33: "Appel à l'aide", 38: "Dans le décor",
  61: "Raid Dynamax", 60: "Expédition Dynamax", 44: "Horde", 54: "Trouée cachée",
};
const methodFr = id => METHOD_FR[id] ?? "Rencontre";

const pokemonMovesBy = groupBy(T.pokemon_moves, r => `${r.pokemon_id}|${r.version_group_id}`);
const MOVE_METHOD = { 1: "L", 2: "E", 3: "T", 4: "M" };

// Valeurs d'une attaque à l'époque d'un jeu (type, puissance, précision changent au fil des générations).
const moveChanges = groupBy(T.move_changelog, r => Number(r.move_id));
function pastMove(moveId, vgOrder) {
  const later = (moveChanges.get(moveId) || [])
    .map(r => ({ ...r, order: vgById.get(Number(r.changed_in_version_group_id))?.order ?? 0 }))
    .filter(r => r.order > vgOrder)
    .sort((a, b) => a.order - b.order);
  if (!later.length) return null;
  const pick = f => later.find(r => r[f] !== "")?.[f];
  const type = pick("type_id"), power = pick("power"), accuracy = pick("accuracy");
  if (type === undefined && power === undefined && accuracy === undefined) return null;
  return [type !== undefined ? TYPE_IDS[Number(type)] : null, power !== undefined ? Number(power) : null, accuracy !== undefined ? Number(accuracy) : null];
}

const dexByVg = groupBy(T.pokedex_version_groups, r => Number(r.version_group_id));
const dexNumbers = groupBy(T.pokemon_dex_numbers, r => Number(r.pokedex_id));

// ── Obtention en solo pour une version ─────────────────────────────────────
function obtainable(game, versionIds) {
  const vg = vgById.get(game.vg);
  const regions = new Set((vgRegions.get(game.vg) || []).map(r => Number(r.region_id)));
  const how = new Map(); // pokemon id -> {loc:Set, from, evo, breed}
  const availLevel = new Map(); // pokemon id -> niveau
  const availBadge = new Map(); // pokemon id -> badges nécessaires (jeux où on le sait)
  // Première rencontre (badges les plus bas) : son niveau et si c'est un lot du casino (jetons à gagner).
  const firstCatch = new Map(); // pokemon id -> { bd, lv, casino }
  const add = (pid, info) => {
    if (!how.has(pid)) { how.set(pid, { loc: new Map(), ...info }); return true; }
    return false;
  };
  for (const v of versionIds) {
    for (const e of encountersByVersion.get(v) || []) {
      const pid = Number(e.pokemon_id);
      const p = pokemon.get(pid);
      if (!p || species.get(p.species).gen > vg.gen) continue;
      const conds = encounterConditions.get(Number(e.id)) || [];
      // Diamant/Perle/Platine seulement : Diamant Étincelant/Perle Scintillante reprennent ces rencontres sans cartouche GBA.
      if (PROGRESS[game.id] && conds.some(c => BLOCKED_CONDITIONS.has(c))) continue;
      add(pid, {});
      const counts = !conds.some(c => IGNORED_CONDITIONS.has(c));
      const lv = counts ? Number(e.min_level) || null : null;
      if (lv && (!availLevel.has(pid) || lv < availLevel.get(pid))) availLevel.set(pid, lv);
      const bd = badgesFor(game.id, locIdent.get(areaLoc.get(Number(e.location_area_id))), encounterSlots.get(Number(e.encounter_slot_id)), conds);
      if (counts && bd != null && (!availBadge.has(pid) || bd < availBadge.get(pid))) availBadge.set(pid, bd);
      if (counts && bd != null) {
        const place = locIdent.get(areaLoc.get(Number(e.location_area_id)));
        // Lots du casino de Céladopole / Doublonville (pas Évoli, cadeau de la même ville).
        const casino = encounterSlots.get(Number(e.encounter_slot_id)) === 18 && CASINO_PLACES.has(place) && p.species !== 133;
        const cur = firstCatch.get(pid), lvl = Number(e.max_level) || Number(e.min_level) || null;
        const better = !cur || bd < cur.bd || (bd === cur.bd && cur.casino && !casino) || (bd === cur.bd && cur.casino === casino && (lvl ?? 0) > (cur.lv ?? 0));
        if (better) firstCatch.set(pid, { bd, lv: lvl, casino });
      }
      const loc = locName(areaLoc.get(Number(e.location_area_id)));
      if (loc) {
        const m = how.get(pid).loc;
        if (!m.has(loc)) m.set(loc, new Set());
        m.get(loc).add(methodFr(encounterSlots.get(Number(e.encounter_slot_id))));
      }
    }
  }
  const sup = SUPPLEMENTS[game.id] || {};
  for (const sid of sup.add || []) {
    const p = variantWithSuffix(sid, game.regionalSuffix, vg.order);
    if (p) add(p.id, { note: sup.notes?.[sid] });
  }
  // Données sans rencontres (jeux récents) : on part du Pokédex du jeu.
  if (game.dexFallback) {
    for (const sid of game.dexSpecies) {
      if ((sup.exclude || []).includes(sid)) continue;
      // Une évolution qui ne se fait que par échange sera traitée plus bas.
      const sp = species.get(sid);
      const rows = (evoByTarget.get(sid) || []).filter(e => vgById.get(e.vg).order <= vg.order && (!SIDE_VGS.has(e.vg) || e.vg === game.vg));
      if (sp.from && !game.tradeFree && rows.length && rows.every(e => e.trigger === 2)) continue;
      if (sp.gen > vg.gen) continue;
      const p = variantWithSuffix(sid, game.regionalSuffix, vg.order);
      if (p) add(p.id, { dex: true });
    }
  }

  const tradeBlocked = new Map(); // pokemon id -> texte
  const edges = []; // [de, vers, niveau minimum] pour calculer le niveau d'obtention
  const evoOk = e => {
    const rowVg = vgById.get(e.vg);
    if (!rowVg || rowVg.order > vg.order) return false;
    // Les jeux « à part » (Let's Go, Légendes) ont leurs propres méthodes, qui ne valent que pour eux.
    if (SIDE_VGS.has(e.vg) && e.vg !== game.vg) return false;
    if (e.multiplayer) return false;
    if (e.location && !regions.has(locRegion.get(e.location))) return false;
    return true;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (const [pid] of [...how]) {
      const p = pokemon.get(pid);
      const suffix = suffixOf(p);
      // Évolutions
      for (const sp of species.values()) {
        if (sp.from !== p.species || sp.gen > vg.gen) continue;
        const rows = (evoByTarget.get(sp.id) || []).filter(evoOk)
          .filter(e => !e.reqForm || formToPokemon.get(e.reqForm) === pid);
        if (!rows.length) continue;
        const target = rows.find(e => e.evoForm)?.evoForm
          ? pokemon.get(formToPokemon.get(rows.find(e => e.evoForm).evoForm))
          : variantWithSuffix(sp.id, suffix, vg.order);
        if (!target) continue;
        const solo = rows.filter(e => e.trigger !== 2 || game.tradeFree);
        if (solo.length) {
          // Évolution par pierre : il faut aussi avoir la pierre (badges).
          edges.push([pid, target.id, Math.min(...solo.map(e => e.level || 0)), Math.min(...solo.map(e => (e.trigger === 3 && e.item ? itemBadges(game.id, e.item) : 0)))]);
          if (add(target.id, { from: p.species, evo: evoText(solo[0]) })) changed = true;
        } else if (!tradeBlocked.has(target.id)) {
          tradeBlocked.set(target.id, `${speciesName(p.species)} → ${evoText(rows[0])}`);
        }
      }
      // Reproduction : on peut obtenir le premier stade de l'évolution.
      if (game.breeding && !noEggs.has(p.species)) {
        let s = species.get(p.species);
        while (s.from && species.get(s.from).gen <= vg.gen) {
          s = species.get(s.from);
          const base = variantWithSuffix(s.id, suffix, vg.order);
          if (base) edges.push([pid, base.id, 0]);
          if (base && add(base.id, { breed: true, from: p.species })) changed = true;
        }
      }
    }
  }
  // Niveau à partir duquel on peut l'avoir : rencontre la plus basse, puis évolutions (niveau requis).
  let relaxed = true;
  while (relaxed) {
    relaxed = false;
    for (const [from, to, lvl, itemBd = 0] of edges) {
      if (!availLevel.has(from)) continue;
      const v = Math.max(availLevel.get(from), lvl);
      if (!availLevel.has(to) || v < availLevel.get(to)) { availLevel.set(to, v); relaxed = true; }
      const bd = availBadge.has(from) ? Math.max(availBadge.get(from), itemBd) : null;
      if (bd != null && (!availBadge.has(to) || bd < availBadge.get(to))) {
        availBadge.set(to, bd); relaxed = true;
      }
    }
  }
  return { how, tradeBlocked, availLevel, availBadge, firstCatch };
}

// ── Adversaires (champions d'arène, Conseil des 4, Maître) ───────────────
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const speciesByNorm = new Map([...species.values()].map(sp => [norm(sp.identifier), sp.id]));
const movesByNorm = new Map(T.moves.map(m => [norm(m.identifier), Number(m.id)]));
const MOVE_ALIAS = { psychicm: "psychic", faintattack: "feintattack", hijumpkick: "highjumpkick", vicegrip: "visegrip",
  conversion2: "conversion2", smellingsalt: "smellingsalts", selfdestruct: "selfdestruct" };
const SPECIES_ALIAS = { nidoranf: "nidoranf", nidoranm: "nidoranm", mrmime: "mrmime", farfetchd: "farfetchd", hooh: "hooh" };
const missing = new Set();
function bossMon(raw, gen) {
  const key = norm(raw.species);
  const sid = speciesByNorm.get(SPECIES_ALIAS[key] ?? key);
  if (!sid) { missing.add(`espèce ${raw.species}`); return null; }
  const p = variantWithSuffix(sid, null, 999);
  const moves = (raw.moves || []).map(m => {
    const k = norm(m);
    const id = movesByNorm.get(MOVE_ALIAS[k] ?? k);
    if (!id) missing.add(`attaque ${m}`);
    return id;
  }).filter(Boolean);
  moves.forEach(id => usedMoves.add(id));
  return { id: p.id, s: sid, n: speciesName(sid), t: typesFor(p.id, gen), b: statsFor(p.id, gen), lv: raw.level, m: moves };
}

// ── Génération ─────────────────────────────────────────────────────────────
fs.mkdirSync(OUT, { recursive: true });
const usedMoves = new Set();
const usedAbilities = new Set();
const gamesIndex = [];

for (const game of GAMES) {
  const vg = vgById.get(game.vg);
  const gen = vg.gen;
  const dexIds = game.dexes ?? (dexByVg.get(game.vg) || []).map(r => Number(r.pokedex_id));
  const dexOrder = new Map(); // species -> [dexIndex, number]
  dexIds.forEach((d, i) => {
    for (const r of dexNumbers.get(d) || []) {
      const sid = Number(r.species_id);
      if (!dexOrder.has(sid)) dexOrder.set(sid, [i, Number(r.pokedex_number)]);
    }
  });
  game.dexSpecies = [...dexOrder.keys()];
  const versions = game.versions.map(v => versionByIdent.get(v).id);
  const mine = obtainable(game, versions);
  const other = game.counterpart
    ? obtainable({ ...game, id: game.counterpart.id }, game.counterpart.versions.map(v => versionByIdent.get(v).id))
    : null;

  // Liste : Pokédex du jeu + tout ce qui est obtenable.
  const speciesList = new Set(dexOrder.keys());
  for (const pid of mine.how.keys()) speciesList.add(pokemon.get(pid).species);
  if (other) for (const pid of other.how.keys()) speciesList.add(pokemon.get(pid).species);
  const notFinal = new Set();
  for (const sp of species.values()) if (sp.from && sp.gen <= gen) notFinal.add(sp.from);
  const chainBase = sid => { let s = species.get(sid); while (s.from && species.get(s.from).gen <= gen) s = species.get(s.from); return s.id; };
  const entries = [];
  for (const sid of speciesList) {
    const sp = species.get(sid);
    if (!sp || sp.gen > gen) continue;
    const variants = variantsOf(sid, vg.order);
    const owned = variants.filter(p => mine.how.has(p.id));
    let shown = owned.length ? owned : variants.filter(p => other?.how.has(p.id));
    if (!shown.length) shown = [variants.find(p => mine.tradeBlocked.has(p.id)) || variantWithSuffix(sid, game.regionalSuffix, vg.order)];
    for (const p of shown) {
      const h = mine.how.get(p.id);
      let status = "ok", why = null;
      if (!h) {
        if (other?.how.has(p.id)) { status = "exclusive"; why = game.counterpart.name; }
        else if (mine.tradeBlocked.has(p.id)) { status = "trade"; why = mine.tradeBlocked.get(p.id); }
        else status = "unavailable";
      }
      const moves = (pokemonMovesBy.get(`${p.id}|${game.vg}`) || pokemonMovesBy.get(`${variantWithSuffix(sid, null, vg.order).id}|${game.vg}`) || [])
        .filter(m => MOVE_METHOD[m.pokemon_move_method_id])
        .map(m => [Number(m.move_id), MOVE_METHOD[m.pokemon_move_method_id], Number(m.level) || 0]);
      const seen = new Set();
      const learn = moves.filter(m => { const k = m[0] + m[1]; if (seen.has(k)) return false; seen.add(k); return true; });
      learn.forEach(m => usedMoves.add(m[0]));
      const abilities = gen < 3 ? [] : (abilitiesBy.get(p.id) || [])
        .filter(a => abilityGen.get(Number(a.ability_id)) <= gen && (a.is_hidden === "0" || gen >= 5))
        .map(a => [Number(a.ability_id), a.is_hidden === "1" ? 1 : 0]);
      abilities.forEach(a => usedAbilities.add(a[0]));
      const suffix = suffixOf(p);
      const name = speciesName(sid) + (suffix && !p.isDefault ? ` (${{ alola: "Alola", galar: "Galar", hisui: "Hisui", paldea: "Paldea" }[suffix]})` : "");
      const order = dexOrder.get(sid);
      entries.push({
        id: p.id, s: sid, n: name, t: typesFor(p.id, gen), st: status,
        ...(why ? { w: why } : {}),
        d: order ? order[1] : null, di: order ? order[0] : 99,
        b: statsFor(p.id, gen),
        ...(abilities.length ? { a: abilities } : {}),
        ...(sp.legendary ? { lg: 1 } : {}),
        ...(sp.mythical ? { my: 1 } : {}),
        ...(notFinal.has(sid) ? { nf: 1 } : {}),
        ch: chainBase(sid),
        ...(h ? { h: {
          ...(h.loc.size ? { l: [...h.loc].slice(0, 6).map(([n, m]) => [n, [...m].join(" / ")]) } : {}),
          ...(h.evo ? { e: `${speciesName(h.from)} → ${h.evo}` } : {}),
          ...(h.breed ? { r: speciesName(h.from) } : {}),
          ...(h.note ? { x: h.note } : {}),
        } } : {}),
        ...(h && mine.availLevel.has(p.id) ? { av: mine.availLevel.get(p.id) } : {}),
        ...(h && mine.availBadge.has(p.id) ? { bd: mine.availBadge.get(p.id) } : {}),
        ...(h && mine.firstCatch.get(p.id)?.bd === mine.availBadge.get(p.id) && mine.firstCatch.get(p.id)?.lv ? { cl: mine.firstCatch.get(p.id).lv } : {}),
        ...(h && mine.firstCatch.get(p.id)?.casino && mine.firstCatch.get(p.id).bd === mine.availBadge.get(p.id) ? { cs: 1 } : {}),
        ...(sp.slowGrowth ? { sg: 1 } : {}),
        ...(h && other && !other.how.has(p.id) ? { vx: 1 } : {}),
        g: sp.gen,
        // Forme apparue dans cette génération (formes d'Alola, de Galar, de Hisui…), hors casquettes de Pikachu.
        ...(!p.isDefault && sid !== 25 && vgById.get(formIntro.get(p.id))?.gen === gen ? { nv: 1 } : {}),
        ...(sp.from && species.get(sp.from).gen <= gen ? { pf: variantWithSuffix(sp.from, suffixOf(p), vg.order)?.id } : {}),
        m: learn,
      });
    }
  }
  // Méga-Évolutions : même disponibilité que le Pokémon de base, avec sa Méga-Gemme.
  if (game.megas) {
    for (const base of [...entries]) {
      if (base.nf) continue;
      for (const p of pokemonBySpecies.get(base.s) || []) {
        const mega = megaForms.get(p.id);
        const ownMega = mega && (mega.intro === game.vg || (game.megaVgs || []).includes(mega.intro));
        if (!mega || (vgById.get(mega.intro)?.order > vg.order && !ownMega)) continue;
        const abilities = (abilitiesBy.get(p.id) || []).map(a => [Number(a.ability_id), 0]);
        abilities.forEach(a => usedAbilities.add(a[0]));
        entries.push({
          ...base, id: p.id, n: mega.name || `Méga-${base.n}`, t: typesFor(p.id, gen), b: statsFor(p.id, gen),
          a: abilities, mg: 1, nv: ownMega ? 1 : undefined,
          h: base.st === "ok" ? { x: `Méga-Évolution de ${base.n} en combat${p.identifier.endsWith("primal") ? "" : ", avec sa Méga-Gemme"}` } : base.h,
        });
      }
    }
  }
  entries.sort((a, b) => a.di - b.di || (a.d ?? 9999) - (b.d ?? 9999) || a.s - b.s || a.id - b.id);
  const movesThen = {};
  for (const id of new Set(entries.flatMap(e => e.m.map(m => m[0])))) {
    const past = pastMove(id, vg.order);
    if (past) movesThen[id] = past;
  }
  const bosses = (await loadBosses(game.id, path.join(ROOT, ".cache", "trainers")))
    .map(b => ({ ...b, team: b.team.map(m => bossMon(m, gen)).filter(Boolean) }));
  for (const b of bosses) for (const m of b.team) for (const id of m.m) {
    if (!movesThen[id]) { const past = pastMove(id, vg.order); if (past) movesThen[id] = past; }
  }
  // Numéros des CT / CS / DT de ce jeu (CT à usage unique jusqu'à la 4e génération).
  const tm = {};
  for (const r of machinesByVg.get(game.vg) || []) {
    const ident = itemIdent.get(Number(r.item_id)) || "";
    const m = ident.match(/^(tm|hm|tr)(\d+)$/);
    if (!m) continue;
    tm[r.move_id] = `${{ tm: "CT", hm: "CS", tr: "DT" }[m[1]]}${m[2].padStart(2, "0")}`;
  }
  // Badges nécessaires pour chaque CT/CS (null : on ne sait pas pour ce jeu). Une CT absente de la table : après la Ligue.
  const tmTable = TM_BADGES[game.id];
  const tmb = tmTable ? Object.fromEntries(Object.entries(tm).map(([id, label]) => [id, tmTable[label] ?? 9])) : null;
  fs.writeFileSync(path.join(OUT, `game-${game.id}.json`), JSON.stringify({ id: game.id, moves: movesThen, pokemon: entries, bosses, tm, ...(tmb ? { tmb } : {}) }));
  const count = entries.filter(e => e.st === "ok").length;
  console.log(`${game.id.padEnd(22)} ${entries.length} Pokémon, ${count} obtenables en solo`);
  gamesIndex.push({
    id: game.id, name: game.name, gen, color: game.color, series: game.series,
    counterpart: game.counterpart?.name ?? null, approx: !!(game.dexFallback || game.approx),
    native: game.dexFallback ? gen : species.get(SUPPLEMENTS[game.id]?.starters?.[0]?.[0] ?? game.dexSpecies[0])?.gen ?? gen,
    badges: !!PROGRESS[game.id],
    megas: !!game.megas, breeding: game.breeding, starters: SUPPLEMENTS[game.id]?.starters ?? [], art: game.art,
  });
}

// Attaques (types/puissance actuels ; catégorie physique/spéciale par type avant la Gen 4 côté client).
// Familles d'attaques utiles aux talents (Poing de Fer, Prognathe, Méga Blaster, Punk Rock, Griffe Dure) :
// c = contact, p = poing, b = morsure, u = onde (pulse), s = son.
const FLAG_LETTERS = { 1: "c", 8: "p", 16: "b", 17: "u", 9: "s" };
const moveFlags = {};
for (const r of T.move_flag_map) {
  const l = FLAG_LETTERS[Number(r.move_flag_id)];
  if (l) moveFlags[r.move_id] = (moveFlags[r.move_id] || "") + l;
}
const moves = {};
for (const m of T.moves) {
  const id = Number(m.id);
  if (!usedMoves.has(id)) continue;
  moves[id] = [moveName(id), TYPE_IDS[Number(m.type_id)], num(m.power), num(m.accuracy), Number(m.damage_class_id), Number(m.generation_id), num(m.pp), moveFlags[m.id] || ""];
}
const abilities = {};
for (const id of usedAbilities) abilities[id] = abilityName(id);
fs.writeFileSync(path.join(OUT, "moves.json"), JSON.stringify(moves));
fs.writeFileSync(path.join(OUT, "abilities.json"), JSON.stringify(abilities));
fs.writeFileSync(path.join(OUT, "games.json"), JSON.stringify(gamesIndex, null, 1));

// « Mon top » : chaque Pokémon rangé dans la génération où il est apparu, avec ses types actuels.
// [id, nom, types, 1 légendaire / 2 fabuleux / 3 Chimère / 4 Paradoxe / 5 légendaire mineur, génération, sorte : "" | "mega" | "primal" | "gmax" | "form"]
// Formes alternatives (Motisma Lavage, Terapagos Téracristal, Superdofin Super…) : génération de leur apparition.
// Méga-Évolutions, Primo et Gigamax aussi : génération de leur apparition (Méga-Dracaufeu en 6G, Gigamax en 8G).
const TOP_REGIONS = { alola: [7, "Alola"], galar: [8, "Galar"], hisui: [8, "Hisui"], paldea: [9, "Paldea"] };
const ULTRA_BEASTS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]);
// Légendaires « mineurs » : trios et groupes (oiseaux, chiens, Regi, lacs, épées, Tokos, Trésors du Fléau, Loyaux…),
// à part des légendaires de jaquette ou d'histoire (Mewtwo, Lugia, Dialga…).
const SUB_LEGENDARY = new Set([
  144, 145, 146, 243, 244, 245, 377, 378, 379, 380, 381, 480, 481, 482, 485, 486, 488,
  638, 639, 640, 641, 642, 645, 772, 773, 785, 786, 787, 788, 891, 892, 894, 895, 896, 897, 905,
  1001, 1002, 1003, 1004, 1014, 1015, 1016, 1017,
]);
// Pokémon Paradoxe (Écarlate / Violet et leurs extensions), y compris ceux classés légendaires.
const PARADOX = new Set([984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010, 1020, 1021, 1022, 1023]);
// Formes sans intérêt pour un classement : variantes de couleur, de taille, de sexe, totems, casquettes de Pikachu…
const SKIP_FORM = /-totem|-cap$|-cosplay|-rock-star|-belle|-pop-star|-phd|-libre|-starter|power-construct|battle-bond|-busted|minior-|pumpkaboo-|gourgeist-|-build$|-mode$|cramorant-|magearna-original$|-plumage|maushold-|dudunsparce-|-female$|morpeko-hangry/;
const formFr = new Map();
for (const f of T.pokemon_forms) if (!formFr.has(Number(f.pokemon_id))) formFr.set(Number(f.pokemon_id), formNameFr.get(Number(f.id)));
// Silhouette de l'espèce (1 boule, 2 serpent, 3 poisson, 4 bras, 5 blob, 6 debout, 7 pattes, 8 quadrupède,
// 9 ailes, 10 tentacules, 11 têtes, 12 humanoïde, 13 ailes d'insecte, 14 armure) : sert au décor animé.
const SHAPE = new Map(T.pokemon_species.map(s => [Number(s.id), Number(s.shape_id) || 0]));
const top = [];
for (const p of pokemon.values()) {
  const sp = species.get(p.species);
  if (!sp) continue;
  const reg = Object.keys(TOP_REGIONS).find(k => p.identifier.endsWith(`-${k}`) || p.identifier.includes(`-${k}-`));
  const kind = p.isDefault ? "" : /-gmax|eternamax/.test(p.identifier) ? "gmax" : /-primal$/.test(p.identifier) ? "primal" : megaForms.has(p.id) || /-mega/.test(p.identifier) ? "mega" : "form";
  if (kind === "form" && (SKIP_FORM.test(p.identifier) || p.species === 25)) continue;
  // Méga, Primo et Gigamax : génération de leur apparition (Méga-Dracaufeu en 6G avec X/Y, Méga-Goupelin en 9G avec Z-A).
  const intro = vgById.get(kind === "mega" || kind === "primal" ? megaForms.get(p.id)?.intro ?? formIntro.get(p.id) : formIntro.get(p.id))?.gen;
  const gen = kind === "" ? sp.gen : kind === "form" && reg ? TOP_REGIONS[reg][0] : intro ?? sp.gen;
  // « Darumacho Normal » → « Darumacho » (Micha : Darumacho et Darumacho de Galar manquaient) ; un doublon est sauté.
  const name = (formFr.get(p.id) || (speciesName(p.species) + (reg ? ` (${TOP_REGIONS[reg][1]})` : ""))).replace(/ Normal$/, "");
  if (top.some(t => t[1] === name)) continue;
  const types = (typesNow.get(p.id) || []).slice().sort((a, b) => a.slot - b.slot).map(r => TYPE_IDS[Number(r.type_id)]);
  const rank = PARADOX.has(p.species) ? 4 : ULTRA_BEASTS.has(p.species) ? 3 : sp.mythical ? 2 : SUB_LEGENDARY.has(p.species) ? 5 : sp.legendary ? 1 : 0;
  top.push([p.id, name, types, rank, gen, kind, SHAPE.get(p.species) || 0, sp.gen]); // 8e : génération de l'espèce
}
top.sort((a, b) => a[4] - b[4] || (a[0] > 10000) - (b[0] > 10000) || a[0] - b[0]);
fs.writeFileSync(path.join(OUT, "top.json"), JSON.stringify(top));
if (missing.size) console.log("Non reconnus :", [...missing].join(", "));
console.log(`OK : ${GAMES.length} jeux, ${Object.keys(moves).length} attaques, ${Object.keys(abilities).length} talents.`);

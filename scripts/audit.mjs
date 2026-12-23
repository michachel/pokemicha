// Contrôle de cohérence : note solo, disponibilité et parcours de chaque Pokémon, dans chaque version.
// Lancer : npx esbuild scripts/audit.mjs --bundle --platform=node --format=esm --outfile=/tmp/audit.mjs && node /tmp/audit.mjs
import fs from "node:fs";
import { prepareGame } from "../src/lib/data.js";
import { setGameContext } from "../src/lib/team.js";
import { soloRating } from "../src/lib/rating.js";
import { progression } from "../src/lib/progress.js";

const DIR = new URL("public/data/", `file://${process.cwd()}/`);
const read = f => JSON.parse(fs.readFileSync(new URL(f, DIR)));
const games = read("games.json"), movesRaw = read("moves.json"), abilities = read("abilities.json");
const out = [];
for (const g of games) {
  const data = prepareGame(read(`game-${g.id}.json`), movesRaw, abilities);
  setGameContext(data.tm, g.gen, data.tmBadges, data.bosses, g.id, data.harmless);
  for (const p of data.pokemon) {
    if (p.status !== "ok" || p.mega) continue;
    const r = soloRating(p, g.gen);
    const prog = data.bosses.length ? progression(p, data.bosses, g.gen) : null;
    out.push({
      game: g.id, gen: g.gen, id: p.id, species: p.species, name: p.name, final: p.soloFinal, legendary: p.legendary || p.mythical,
      grade: r.grade, total: Math.round(r.total * 10) / 10, badges: p.badges, avail: p.avail, bst: p.bst, stats: p.stats,
      phases: prog ? prog.phases.map(ph => ph.grade ?? "-").join("") : null,
      reasons: r.reasons.map(([s, t]) => s + t),
      how: p.how,
    });
  }
}
fs.writeFileSync(process.argv[2] || "/tmp/audit.json", JSON.stringify(out));
console.log(out.length, "lignes");

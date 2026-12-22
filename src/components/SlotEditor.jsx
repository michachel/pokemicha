import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { artwork, statRows, statTotal } from "../lib/data";
import { moveCategory, TYPE_FR, TYPE_COLORS } from "../lib/types";
import { TypeBadge, Grade, AccuracyChoice, inkOn } from "./ui";
import { usePrefs } from "../lib/prefs";
import { soloRating } from "../lib/rating";
import { progression, VERDICT_FR } from "../lib/progress";
import { matchup } from "../lib/analysis";
import { defaultMoves, coverageIdeas, neutralDamage, drawbackNote, typeCoverage, tmLabel, casinoOnly, infiniteTM, shopTM } from "../lib/team";

const METHOD = { L: "Niveau", M: "CT / CS", T: "Tuteur", E: "Reproduction" };
const CATEGORY = { physical: "Physique", special: "Spéciale", status: "Statut" };

export default function SlotEditor({ member, game, bosses = [], taken, onChange, onRemove, onAdd, addLabel, onClose }) {
  const { pokemon, ability, moves } = member;
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [kind, setKind] = useState("offensive");
  const [sort, setSort] = useState({ key: "force", dir: -1 });
  const [byType, setByType] = useState(true);
  const dialog = useRef(null);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  // Une ligne par attaque, avec toutes ses façons de l'apprendre.
  const learn = useMemo(() => {
    const map = new Map();
    for (const l of pokemon.learnset) {
      if (!map.has(l.move.id)) map.set(l.move.id, { move: l.move, methods: [] });
      map.get(l.move.id).methods.push(l.method === "L" ? `Niv. ${l.level || 1}` : l.method === "M" ? (tmLabel(l.move.id) ? `${tmLabel(l.move.id)}${infiniteTM(l.move.id) ? " ∞" : ""}` : METHOD.M) : METHOD[l.method]);
      map.get(l.move.id).keys = [...(map.get(l.move.id).keys || []), l.method];
      if (l.method === "L") map.get(l.move.id).level = Math.min(map.get(l.move.id).level ?? 999, l.level || 1);
    }
    return [...map.values()].map(r => {
      const cat = moveCategory(r.move, game.gen);
      const offensive = cat !== "status" && (r.move.power || r.move.range || r.move.fixed);
      return {
        ...r, cat, offensive,
        force: r.move.power && cat !== "status" ? neutralDamage(r.move, pokemon, game.gen) : 0,
        sortLevel: r.level ?? 999,
      };
    });
  }, [pokemon, game.gen]);

  const { accuracy } = usePrefs();
  const ideas = useMemo(() => coverageIdeas(pokemon, moves, game.gen, 4), [pokemon, moves, game.gen, accuracy]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = query.trim().toLowerCase();
  const SORTS = {
    name: r => r.move.name, type: r => TYPE_FR[r.move.type], cat: r => r.cat,
    power: r => (r.move.range ? r.move.range[1] : r.move.power ?? -1), accuracy: r => r.move.accuracy ?? 101,
    force: r => r.force, learn: r => r.sortLevel,
  };
  const cmp = (key, dir) => (a, b) => {
    const x = SORTS[key](a), y = SORTS[key](b);
    return (typeof x === "string" ? x.localeCompare(y, "fr") : x - y) * dir;
  };
  const filtered = learn.filter(l =>
    (method === "all" || l.keys.includes(method)) &&
    (kind === "all" || (kind === "offensive" ? l.offensive : !l.offensive)) &&
    (!q || l.move.name.toLowerCase().includes(q) || (TYPE_FR[l.move.type] || "").toLowerCase().includes(q)));
  // Groupes par type : le type qui frappe le plus fort d'abord, puis les attaques par force dans chaque groupe.
  const groupBest = new Map();
  for (const l of filtered) groupBest.set(l.move.type, Math.max(groupBest.get(l.move.type) ?? 0, l.force));
  const byGroup = (a, b) => (groupBest.get(b.move.type) - groupBest.get(a.move.type)) || cmp("type", 1)(a, b);
  const shown = filtered.sort((a, b) => (byType && byGroup(a, b)) || cmp(sort.key, sort.dir)(a, b) || cmp("name", 1)(a, b));
  const header = (key, label, title) => (
    <th aria-sort={sort.key === key ? (sort.dir > 0 ? "ascending" : "descending") : "none"} title={title}>
      <button className="sort-button" onClick={() => setSort(s => ({ key, dir: s.key === key ? -s.dir : (["name", "type", "learn", "cat"].includes(key) ? 1 : -1) }))}>
        {label}{sort.key === key ? (sort.dir > 0 ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );

  function toggleMove(move) {
    const has = moves.some(m => m.id === move.id);
    if (has) onChange({ ...member, moves: moves.filter(m => m.id !== move.id) });
    else if (moves.length < 4) onChange({ ...member, moves: [...moves, move] });
  }

  const max = 255;
  return (
    <dialog ref={dialog} className="editor" onClose={onClose} onClick={e => e.target === dialog.current && onClose()}>
      <div className="editor-inner">
        <header className="editor-head">
          <img src={artwork(pokemon.id)} alt="" width="140" height="140" />
          <div>
            <h2>{pokemon.name}</h2>
            <div className="slot-types">{pokemon.types.map(t => <TypeBadge key={t} type={t} />)}</div>
            <HowToGet pokemon={pokemon} />
          </div>
          <button className="close" onClick={onClose} aria-label="Fermer">×</button>
        </header>

        <div className="editor-body">
          <div className="editor-side">
            <h3>Statistiques de base</h3>
            <dl className="stats">
              {statRows(pokemon, game.gen).map(({ i, label, value: v }) => (
                <div key={i} className="stat">
                  <dt>{label}</dt>
                  <dd>
                    <span className="stat-value">{v}</span>
                    <span className="stat-bar"><span style={{ width: `${(v / max) * 100}%` }} /></span>
                  </dd>
                </div>
              ))}
              <div className="stat total"><dt>Total</dt><dd><span className="stat-value">{statTotal(pokemon, game.gen)}</span></dd></div>
            </dl>

            <SoloInfo pokemon={pokemon} gen={game.gen} />
            <ProgressInfo pokemon={pokemon} bosses={bosses} gen={game.gen} />
            <BossInfo member={member} bosses={bosses} gen={game.gen} />
            {pokemon.abilities.length > 0 && (
              <>
                <h3>Talent</h3>
                <div className="ability-list" role="radiogroup">
                  {pokemon.abilities.filter(a => !a.hidden || ability === a.id).map(a => (
                    <label key={a.id} className="ability">
                      <input type="radio" name="ability" checked={ability === a.id}
                        onChange={() => onChange({ ...member, ability: a.id })} />
                      {a.name}{a.hidden && <span className="muted"> (talent caché)</span>}
                    </label>
                  ))}
                </div>
                {pokemon.abilities.some(a => a.hidden && a.id !== ability) && (
                  <p className="muted small">
                    Talent caché : {pokemon.abilities.filter(a => a.hidden).map(a => a.name).join(", ")}. Les Pokémon
                    sauvages ne l'ont pas : en solo, il ne s'obtient que dans des cas particuliers, donc on ne le propose pas.
                  </p>
                )}
              </>
            )}
            {onRemove && <button className="danger-button" onClick={onRemove}>Retirer de l'équipe</button>}
            {!onRemove && (
              <button className="add-button" onClick={onAdd} disabled={!onAdd}>{addLabel ?? "Ajouter à l'équipe"}</button>
            )}
          </div>

          <div className="editor-moves">
            <div className="moves-head">
              <h3>Attaques <span className="count">{moves.length}/4</span></h3>
              <button className="ghost-button small-button" onClick={() => onChange({ ...member, moves: defaultMoves(pokemon, game.gen, taken) })}>
                Proposer un build
              </button>
              <AccuracyChoice />
            </div>
            <div className="chosen-moves">
              {moves.map(m => (
                <button key={m.id} className="move-chip removable" data-type={m.type} onClick={() => toggleMove(m)}
                  aria-label={`Retirer ${m.name}`}>
                  {m.name} <span aria-hidden="true">×</span>
                </button>
              ))}
              {!moves.length && <span className="muted">Choisis jusqu'à 4 attaques dans la liste.</span>}
            </div>
            <MoveCoverage moves={moves} gen={game.gen} />
            {ideas.length > 0 && (
              <div className="ideas">
                <p className="muted small">Pour frapper plus fort (force actuelle → avec cette attaque){moves.length >= 4 ? " (retire une attaque pour en ajouter une)" : ""} :</p>
                <ul>
                  {ideas.map(({ move, gains }) => (
                    <li key={move.id}>
                      <button className="move-chip idea" data-type={move.type} onClick={() => toggleMove(move)} disabled={moves.length >= 4}>
                        {move.name}
                      </button>
                      <span className="muted small">
                        plus fort contre{" "}
                        {gains.slice(0, 4).map((g, k) => (
                          <span key={g.type}>{k > 0 && ", "}<strong>{TYPE_FR[g.type]}</strong> ({g.from} → {g.to})</span>
                        ))}
                        {gains.length > 4 && <> et {gains.length - 4} autre{gains.length > 5 ? "s" : ""}</>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="filters">
              <input type="search" placeholder="Chercher une attaque ou un type" value={query}
                onChange={e => setQuery(e.target.value)} aria-label="Chercher une attaque" />
              <select value={method} onChange={e => setMethod(e.target.value)} aria-label="Façon de l'apprendre">
                <option value="all">Toutes</option>
                {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={kind} onChange={e => setKind(e.target.value)} aria-label="Sorte d'attaque">
                <option value="offensive">Attaques offensives</option>
                <option value="status">Attaques de statut</option>
                <option value="all">Toutes les attaques</option>
              </select>
              <label className="check">
                <input type="checkbox" checked={byType} onChange={e => setByType(e.target.checked)} />
                Grouper par type
              </label>
            </div>
            <table className="move-table">
              <thead>
                <tr>
                  {header("name", "Attaque")}{header("type", "Type")}{header("cat", "Cat.")}{header("power", "Puis.")}
                  {header("accuracy", "Préc.")}
                  {header("force", "Force", "Puissance × Attaque ou Atq. Spé. au niveau 50 ÷ 100 × 1,5 si l'attaque est de son type")}
                  {header("learn", "Apprise")}
                </tr>
              </thead>
              <tbody>
                {shown.map(({ move, methods, cat, force }, i) => {
                  const chosen = moves.some(m => m.id === move.id);
                  const newGroup = byType && (i === 0 || shown[i - 1].move.type !== move.type);
                  return (
                    <Fragment key={move.id}>
                    {newGroup && (
                      <tr className="type-group"><td colSpan={7}><TypeBadge type={move.type} small /></td></tr>
                    )}
                    <tr className={chosen ? "chosen" : ""}>
                      <td>
                        <button className="move-pick" onClick={() => toggleMove(move)} disabled={!chosen && moves.length >= 4}
                          aria-pressed={chosen}>
                          {move.name}
                        </button>
                        {drawbackNote(move) && <span className="drawback" title={drawbackNote(move)}> ⚠</span>}
                      </td>
                      <td><TypeBadge type={move.type} small /></td>
                      <td>{CATEGORY[cat]}</td>
                      <td title={move.fixed || (move.range ? `Variable, de ${move.range[0]} à ${move.range[1]}` : undefined)}>
                        {move.fixed ? "Fixe" : move.range ? `${move.range[0]}–${move.range[1]}` : move.multi ?? move.power ?? "–"}
                      </td>
                      <td>{move.accuracy ?? "–"}</td>
                      <td>{force ? Math.round(force) : "–"}{move.range && force ? "*" : ""}</td>
                      <td className="muted" title={methods.some(x => x.endsWith("∞")) ? "∞ : s'apprend autant de fois qu'on veut (CS, CT réutilisable ou achetable à volonté)" : undefined}>
                        {methods.join(", ")}
                        {methods.some(x => x.endsWith("∞")) && <span className="infinite-note" title="S'apprend autant de fois qu'on veut (CS, CT réutilisable ou achetable à volonté)"> </span>}
                        {casinoOnly(move.id) && <span className="casino-warn" title="Cette CT ne s'obtient qu'au casino : beaucoup de jetons à gagner. Le site ne la propose pas."> ⚠ casino seulement</span>}
                      </td>
                    </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!shown.length && <p className="muted">Aucune attaque ne correspond.</p>}
            {shown.some(r => r.methods.some(x => x.endsWith("∞"))) && (
              <p className="muted small">∞ : s'apprend autant de fois qu'on veut (CS{shown.some(r => shopTM(r.move.id)) ? ", CT achetable à volonté au Centre Commercial de Céladon" : ", CT réutilisable"}).</p>
            )}
            {shown.some(r => r.move.range && r.force) && (
              <p className="muted small">* Puissance variable : la force est calculée avec une valeur typique (Retour avec l'amitié au maximum, 60 pour Balayage ou Nœud Herbe).</p>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

export function HowToGet({ pokemon }) {
  const h = pokemon.how;
  if (!h) return null;
  return (
    <div className="how">
      {h.locations.length > 0 && (
        <p><strong>Où le trouver :</strong> {h.locations.map(([place, method]) => `${place} (${method})`).join(", ")}</p>
      )}
      {h.evolution && <p><strong>Évolution :</strong> {h.evolution}</p>}
      {h.breeding && <p><strong>Œuf :</strong> en faisant se reproduire {h.breeding}</p>}
      {h.note && <p>{h.note}</p>}
    </div>
  );
}

function SoloInfo({ pokemon, gen }) {
  const rating = soloRating(pokemon, gen);
  return (
    <>
      {rating && (
        <>
          <h3>Pour une partie solo</h3>
          <div className="solo-box">
            <Grade rating={rating} large />
            <ul className="reasons">{rating.reasons.map((r, k) => <li key={k} data-sign={r[0]}>{r[1]}</li>)}</ul>
          </div>
        </>
      )}
    </>
  );
}

function BossInfo({ member, bosses, gen }) {
  const main = bosses.filter(b => b.role !== "Après la Ligue");
  if (!main.length) return null;
  const team = [member];
  const strong = [], risky = [], danger = [];
  for (const b of main) {
    const rows = b.team.map(foe => matchup(team, foe, gen));
    const hits = rows.filter(r => r.best && r.best.eff >= 2).length;
    const threatened = rows.filter(r => r.threats.some(t => t.mult >= 2)).length;
    const label = b.note ? `${b.name} (${b.note.replace("Si tu as choisi ", "")})` : b.name;
    const isStrong = hits * 2 >= b.team.length, isDanger = threatened * 2 >= b.team.length;
    // Florizarre contre Auguste : Séisme touche fort les Feu, mais les Feu le touchent fort aussi.
    if (isStrong && isDanger) risky.push(label);
    else if (isStrong) strong.push(`${label} ${hits}/${b.team.length}`);
    else if (isDanger) danger.push(label);
  }
  return (
    <details className="fold">
      <summary><h3>Avec ton build, en fin de partie</h3></summary>
      <p className="boss-mini"><strong>Efficace contre :</strong>{strong.length ? strong.join(", ") : "personne en particulier"}</p>
      {risky.length > 0 && <p className="boss-mini"><strong>Risqué contre :</strong>{risky.join(", ")}</p>}
      <p className="boss-mini"><strong>En danger contre :</strong>{danger.length ? danger.join(", ") : "personne en particulier"}</p>
      <p className="muted small">« Efficace » : super efficace sur au moins la moitié de l'équipe adverse. « Risqué » : eux aussi le touchent fort.</p>
    </details>
  );
}

// Au fil de l'aventure : chaque champion au niveau où on l'affronte, avec la forme et les attaques apprises à ce moment.
function ProgressInfo({ pokemon, bosses, gen }) {
  if (pokemon.status !== "ok") return null;
  const prog = progression(pokemon, bosses, gen);
  if (!prog) return null;
  return (
    <details className="fold" open>
      <summary><h3>Au fil de l'aventure</h3></summary>
      <div className="phases">
        {prog.phases.map(ph => (
          <div key={ph.label} className="phase">
            <span className={`grade grade-${ph.grade ?? "none"}`}>{ph.grade ?? "–"}</span>
            <span>{ph.label}</span>
          </div>
        ))}
      </div>
      <ul className="progress-list">
        {prog.checks.map(c => (
          <li key={c.boss.role + c.boss.name} className={`pv-${c.verdict}`}>
            <span className="pl-boss">{c.boss.name.replace(" (ton rival)", "")} <span className="muted">niv. {c.level}</span></span>
            <span className="pl-form">
              {c.form ? <>{c.form.name}{c.bestMove ? `, ${c.bestMove.name}` : ", aucune attaque"}</> : <span className="muted">pas encore obtenable</span>}
            </span>
            <span className="pl-verdict">{VERDICT_FR[c.verdict]}</span>
            {c.tmHelp && (
              <span className="pl-tm">avec {c.tmHelp.move.name}{tmLabel(c.tmHelp.move.id) ? ` (${tmLabel(c.tmHelp.move.id)})` : ""} : {VERDICT_FR[c.tmHelp.verdict].toLowerCase()}{c.tmHelp.unsure ? " (si tu l'as déjà)" : ""}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="muted small">Sa forme et ses attaques à ce moment-là, 2 niveaux au-dessus du meilleur Pokémon du champion. « Avec … » : une CT qui changerait le résultat.</p>
    </details>
  );
}

// Les 18 types (selon la génération) et ce que les attaques choisies leur font.
const EFF_LABEL = { 4: "Super efficace", 2: "Super efficace", 1: "Neutre", 0.5: "Pas très efficace", 0.25: "Pas très efficace", 0: "Aucun effet" };
function MoveCoverage({ moves, gen }) {
  const cov = typeCoverage(moves, gen);
  if (cov.every(c => c.eff === null)) return null;
  const count = k => cov.filter(c => (k === "super" ? c.eff >= 2 : k === "neutral" ? c.eff === 1 : c.eff < 1)).length;
  const weak = cov.filter(c => c.eff < 1);
  return (
    <div className="move-coverage">
      <p className="muted small">
        Avec ces attaques : super efficace contre <strong>{count("super")}</strong> types, neutre contre {count("neutral")}
        {weak.length > 0 && <>, mal contre {weak.map(c => TYPE_FR[c.type]).join(", ")}</>}.
      </p>
      <ul className="cov-grid">
        {cov.map(({ type, eff }) => (
          <li key={type} className={`cov-cell ${eff >= 2 ? "cov-super" : eff === 1 ? "cov-neutral" : eff === 0 ? "cov-none" : "cov-resist"}`}
            style={{ "--t": TYPE_COLORS[type], "--tink": inkOn(TYPE_COLORS[type]) }} title={`${TYPE_FR[type]} : ${EFF_LABEL[eff] ?? ""}`}>
            {TYPE_FR[type]}
          </li>
        ))}
      </ul>
    </div>
  );
}

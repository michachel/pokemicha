import { useEffect, useMemo, useRef, useState } from "react";
import { artwork } from "../lib/data";
import { moveCategory, TYPE_FR } from "../lib/types";
import { TypeBadge } from "./ui";
import { defaultMoves, coverageIdeas, neutralDamage } from "../lib/team";

const STAT_NAMES = ["PV", "Attaque", "Défense", "Atq. Spé.", "Déf. Spé.", "Vitesse"];
const METHOD = { L: "Niveau", M: "CT / CS", T: "Tuteur", E: "Reproduction" };
const CATEGORY = { physical: "Physique", special: "Spéciale", status: "Statut" };

export default function SlotEditor({ member, game, onChange, onRemove, onClose }) {
  const { pokemon, ability, moves } = member;
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [kind, setKind] = useState("offensive");
  const [sort, setSort] = useState({ key: "force", dir: -1 });
  const [byType, setByType] = useState(false);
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
      map.get(l.move.id).methods.push(l.method === "L" ? `Niv. ${l.level || 1}` : METHOD[l.method]);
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

  const ideas = useMemo(() => coverageIdeas(pokemon, moves, game.gen, 4), [pokemon, moves, game.gen]);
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
  const shown = learn.filter(l =>
    (method === "all" || l.keys.includes(method)) &&
    (kind === "all" || (kind === "offensive" ? l.offensive : !l.offensive)) &&
    (!q || l.move.name.toLowerCase().includes(q) || (TYPE_FR[l.move.type] || "").toLowerCase().includes(q)))
    .sort((a, b) => (byType && cmp("type", 1)(a, b)) || cmp(sort.key, sort.dir)(a, b) || cmp("name", 1)(a, b));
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
              {pokemon.stats.map((v, i) => (
                <div key={i} className="stat">
                  <dt>{STAT_NAMES[i]}</dt>
                  <dd>
                    <span className="stat-value">{v}</span>
                    <span className="stat-bar"><span style={{ width: `${(v / max) * 100}%` }} /></span>
                  </dd>
                </div>
              ))}
              <div className="stat total"><dt>Total</dt><dd><span className="stat-value">{pokemon.bst}</span></dd></div>
            </dl>

            {pokemon.abilities.length > 0 && (
              <>
                <h3>Talent</h3>
                <div className="ability-list" role="radiogroup">
                  {pokemon.abilities.map(a => (
                    <label key={a.id} className="ability">
                      <input type="radio" name="ability" checked={ability === a.id}
                        onChange={() => onChange({ ...member, ability: a.id })} />
                      {a.name}{a.hidden && <span className="muted"> (talent caché)</span>}
                    </label>
                  ))}
                </div>
              </>
            )}
            <button className="danger-button" onClick={onRemove}>Retirer de l'équipe</button>
          </div>

          <div className="editor-moves">
            <div className="moves-head">
              <h3>Attaques <span className="count">{moves.length}/4</span></h3>
              <button className="ghost-button small-button" onClick={() => onChange({ ...member, moves: defaultMoves(pokemon, game.gen) })}>
                Proposer un build
              </button>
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
            {ideas.length > 0 && (
              <div className="ideas">
                <p className="muted small">Idées pour toucher fort d'autres types{moves.length >= 4 ? " (retire une attaque pour en ajouter une)" : ""} :</p>
                <ul>
                  {ideas.map(({ move, gain }) => (
                    <li key={move.id}>
                      <button className="move-chip idea" data-type={move.type} onClick={() => toggleMove(move)} disabled={moves.length >= 4}>
                        {move.name}
                      </button>
                      <span className="muted small">super efficace contre {gain.map(t => TYPE_FR[t]).join(", ")}</span>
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
                {shown.map(({ move, methods, cat, force }) => {
                  const chosen = moves.some(m => m.id === move.id);
                  return (
                    <tr key={move.id} className={chosen ? "chosen" : ""}>
                      <td>
                        <button className="move-pick" onClick={() => toggleMove(move)} disabled={!chosen && moves.length >= 4}
                          aria-pressed={chosen}>
                          {move.name}
                        </button>
                      </td>
                      <td><TypeBadge type={move.type} small /></td>
                      <td>{CATEGORY[cat]}</td>
                      <td title={move.fixed || (move.range ? `Variable, de ${move.range[0]} à ${move.range[1]}` : undefined)}>
                        {move.fixed ? "Fixe" : move.range ? `${move.range[0]}–${move.range[1]}` : move.power ?? "–"}
                      </td>
                      <td>{move.accuracy ?? "–"}</td>
                      <td>{force ? Math.round(force) : "–"}{move.range && force ? "*" : ""}</td>
                      <td className="muted">{methods.join(", ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!shown.length && <p className="muted">Aucune attaque ne correspond.</p>}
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

import { useEffect, useMemo, useRef, useState } from "react";
import { artwork } from "../lib/data";
import { moveCategory, TYPE_FR } from "../lib/types";
import { TypeBadge } from "./ui";

const STAT_NAMES = ["PV", "Attaque", "Défense", "Atq. Spé.", "Déf. Spé.", "Vitesse"];
const METHOD = { L: "Niveau", M: "CT / CS", T: "Tuteur", E: "Reproduction" };
const CATEGORY = { physical: "Physique", special: "Spéciale", status: "Statut" };

export default function SlotEditor({ member, game, onChange, onRemove, onClose }) {
  const { pokemon, ability, moves } = member;
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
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
    }
    return [...map.values()].sort((a, b) => a.move.name.localeCompare(b.move.name, "fr"));
  }, [pokemon]);

  const q = query.trim().toLowerCase();
  const shown = learn.filter(l =>
    (method === "all" || l.keys.includes(method)) &&
    (!q || l.move.name.toLowerCase().includes(q) || (TYPE_FR[l.move.type] || "").toLowerCase().includes(q)));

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
            <h3>Attaques <span className="count">{moves.length}/4</span></h3>
            <div className="chosen-moves">
              {moves.map(m => (
                <button key={m.id} className="move-chip removable" data-type={m.type} onClick={() => toggleMove(m)}
                  aria-label={`Retirer ${m.name}`}>
                  {m.name} <span aria-hidden="true">×</span>
                </button>
              ))}
              {!moves.length && <span className="muted">Choisis jusqu'à 4 attaques dans la liste.</span>}
            </div>
            <div className="filters">
              <input type="search" placeholder="Chercher une attaque ou un type" value={query}
                onChange={e => setQuery(e.target.value)} aria-label="Chercher une attaque" />
              <select value={method} onChange={e => setMethod(e.target.value)} aria-label="Façon de l'apprendre">
                <option value="all">Toutes</option>
                {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <table className="move-table">
              <thead>
                <tr><th>Attaque</th><th>Type</th><th>Cat.</th><th>Puis.</th><th>Préc.</th><th>Apprise</th></tr>
              </thead>
              <tbody>
                {shown.map(({ move, methods }) => {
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
                      <td>{CATEGORY[moveCategory(move, game.gen)]}</td>
                      <td>{move.power ?? "–"}</td>
                      <td>{move.accuracy ?? "–"}</td>
                      <td className="muted">{methods.join(", ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!shown.length && <p className="muted">Aucune attaque ne correspond.</p>}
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

import { sprite } from "../lib/data";
import { soloRating, naturalStab, levelUpAttacks, whenText } from "../lib/rating";
import { TypeBadge, Grade } from "./ui";

const STAT_NAMES = ["PV", "Attaque", "Défense", "Atq. Spé.", "Déf. Spé.", "Vitesse"];

export default function Compare({ list, gen, onRemove, onClear }) {
  const ratings = list.map(p => soloRating(p, gen));
  const best = values => Math.max(...values);
  const bstBest = best(list.map(p => p.bst));
  const key = r => r ? (r.badges ?? 99) * 1000 + (r.start ?? 999) : 1e9;
  const availBest = Math.min(...ratings.map(key));
  return (
    <section className="compare" aria-label="Comparaison">
      <div className="compare-head">
        <h3>Comparaison</h3>
        <button className="link-button" onClick={onClear}>Tout retirer</button>
      </div>
      <table>
        <thead>
          <tr>
            <th />
            {list.map(p => (
              <th key={p.id}>
                <img src={sprite(p.id)} alt="" width="56" height="56" /> {p.name}{" "}
                <button className="link-button small" onClick={() => onRemove(p)} aria-label={`Retirer ${p.name}`}>retirer</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr><th>Types</th>{list.map(p => <td key={p.id}>{p.types.map(t => <TypeBadge key={t} type={t} small />)}</td>)}</tr>
          <tr><th>Note solo</th>{list.map((p, i) => <td key={p.id}><Grade rating={ratings[i]} /></td>)}</tr>
          <tr>
            <th>Obtenable</th>
            {list.map((p, i) => (
              <td key={p.id} className={key(ratings[i]) === availBest ? "best" : ""}>
                {whenText(ratings[i]) ?? "?"}
                {ratings[i]?.startFrom && <span className="muted"> ({ratings[i].startFrom}), forme finale niv. {p.avail}</span>}
              </td>
            ))}
          </tr>
          {STAT_NAMES.map((n, k) => {
            const top = best(list.map(p => p.stats[k]));
            return <tr key={n}><th>{n}</th>{list.map(p => <td key={p.id} className={p.stats[k] === top ? "best" : ""}>{p.stats[k]}</td>)}</tr>;
          })}
          <tr><th>Total</th>{list.map(p => <td key={p.id} className={p.bst === bstBest ? "best" : ""}>{p.bst}</td>)}</tr>
          <tr>
            <th>Meilleure attaque de son type sans CT</th>
            {list.map(p => {
              const s = naturalStab(p, gen);
              return <td key={p.id}>{s ? `${s.move.name} (niv. ${s.level}${s.from ? `, ${s.from}` : ""}, puiss. ${s.move.power})` : "Aucune avant le niv. 50"}</td>;
            })}
          </tr>
          <tr>
            <th>Attaques offensives apprises par niveau</th>
            {list.map(p => (
              <td key={p.id} className="small">
                {levelUpAttacks(p, gen).map(l => `${l.move.name} ${l.level || 1}${l.from ? ` (${l.from})` : ""}`).join(", ") || "Aucune"}
              </td>
            ))}
          </tr>
          <tr>
            <th>Points forts / faibles</th>
            {list.map((p, i) => (
              <td key={p.id}>
                <ul className="reasons">{ratings[i]?.reasons.map((r, k) => <li key={k} data-sign={r[0]}>{r[1]}</li>)}</ul>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  );
}

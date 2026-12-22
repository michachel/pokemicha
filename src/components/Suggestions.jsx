import { useMemo, useState } from "react";
import { suggest } from "../lib/analysis";
import { sprite } from "../lib/data";
import { TypeBadge, Grade } from "./ui";
import { soloRating } from "../lib/rating";
import { RULES } from "../lib/rules";
import { HowToGet } from "./SlotEditor";

export default function Suggestions({ team, pool, gen, accuracy, teamFull, onAdd }) {
  const [legendary, setLegendary] = useState(false);
  // La note solo compte aussi : entre deux Pokémon qui règlent la même faiblesse, le meilleur passe devant.
  const ratings = useMemo(() => new Map(), [pool, gen]);
  const rate = p => { if (!ratings.has(p.id)) ratings.set(p.id, soloRating(p, gen)); return ratings.get(p.id); };
  const list = useMemo(() => suggest(team, pool, gen, { allowLegendary: legendary, limit: 30 })
    .map(x => ({ ...x, rating: rate(x.pokemon), score: x.score + (RULES.suggestions.gradeBonus[rate(x.pokemon)?.grade] ?? 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 8), [team, pool, gen, legendary, accuracy]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!team.some(Boolean)) {
    return <p className="muted empty">Commence ton équipe avec un ou deux Pokémon, les suggestions viendront compléter ses faiblesses.</p>;
  }
  return (
    <div>
      <div className="filters">
        <p className="analysis-summary">Pokémon obtenables en solo qui couvrent le mieux les faiblesses de ton équipe.</p>
        <label className="check">
          <input type="checkbox" checked={legendary} onChange={e => setLegendary(e.target.checked)} />
          Inclure les légendaires et fabuleux
        </label>
      </div>
      {!list.length && <p className="muted empty">Rien à suggérer : ton équipe n'a pas de faiblesse marquée.</p>}
      <ul className="suggest-list">
        {list.map(({ pokemon: p, fixes, hurts, hits, counters, rating }) => (
          <li key={p.id} className="suggest-card">
            <img src={sprite(p.id)} alt="" width="72" height="72" loading="lazy" />
            <div className="suggest-main">
              <div className="suggest-title">
                <Grade rating={rating} />
                <strong>{p.name}</strong>
                {p.types.map(t => <TypeBadge key={t} type={t} small />)}
              </div>
              {fixes.length > 0 && <p>Résiste à {fixes.map(t => <TypeBadge key={t} type={t} small />)}</p>}
              {counters.length > 0 && <p>Frappe fort ce qui menace ton équipe : {counters.map(t => <TypeBadge key={t} type={t} small />)}</p>}
              {hits.length > 0 && <p>Touche fort {hits.map(t => <TypeBadge key={t} type={t} small />)}</p>}
              {hurts.length > 0 && <p className="muted">Mais aussi faible à {hurts.map(t => <TypeBadge key={t} type={t} small />)}</p>}
              <HowToGet pokemon={p} />
            </div>
            <button className="add-button" disabled={teamFull} onClick={() => onAdd(p)}>Ajouter</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

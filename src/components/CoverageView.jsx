import { coverageReport } from "../lib/analysis";
import { sprite } from "../lib/data";
import { TypeBadge, Mult } from "./ui";

export default function CoverageView({ team, gen }) {
  const members = team.filter(Boolean);
  if (!members.length) return <p className="muted empty">Ajoute des Pokémon à ton équipe pour voir ce qu'elle touche efficacement.</p>;
  const rows = coverageReport(team, gen);
  const missing = rows.filter(r => r.best < 2);
  const guessed = members.some(m => !m.moves.some(x => x.power));

  return (
    <div>
      <p className="analysis-summary">
        {missing.length
          ? <>Aucune attaque super efficace contre : {missing.map(r => <TypeBadge key={r.type} type={r.type} small />)}</>
          : "Ton équipe a une attaque super efficace contre chaque type."}
      </p>
      {guessed && (
        <p className="muted small">Pour les Pokémon sans attaque offensive choisie, on suppose des attaques de leurs propres types.</p>
      )}
      <div className="matrix-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">Type adverse</th>
              {members.map((m, i) => (
                <th key={i} scope="col" title={m.pokemon.name}>
                  <img src={sprite(m.pokemon.id)} alt={m.pokemon.name} width="40" height="40" />
                </th>
              ))}
              <th scope="col">Meilleur</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.type} className={r.best < 1 ? "row-alert" : ""}>
                <th scope="row"><TypeBadge type={r.type} /></th>
                {r.per.map((v, i) => <td key={i}><Mult value={v} /></td>)}
                <td><Mult value={r.best} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

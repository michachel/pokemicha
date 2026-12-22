import { weaknessReport } from "../lib/analysis";
import { sprite } from "../lib/data";
import { TypeBadge, Mult } from "./ui";

export default function WeaknessView({ team, gen }) {
  const members = team.filter(Boolean);
  if (!members.length) return <p className="muted empty">Ajoute des Pokémon à ton équipe pour voir ses faiblesses.</p>;
  const rows = weaknessReport(team, gen).sort((a, b) => b.net - a.net || b.weak - a.weak);
  const holes = rows.filter(r => r.net >= 2 || (r.weak >= 3));

  return (
    <div>
      {holes.length > 0 ? (
        <p className="analysis-summary">
          Points faibles : {holes.map(r => <TypeBadge key={r.type} type={r.type} small />)}
          <span>: plusieurs membres y sont faibles et peu y résistent.</span>
        </p>
      ) : (
        <p className="analysis-summary">Aucun type ne met en difficulté plus d'un membre sans réponse dans l'équipe.</p>
      )}
      <div className="matrix-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">Attaque reçue</th>
              {members.map((m, i) => (
                <th key={i} scope="col" title={m.pokemon.name}>
                  <img src={sprite(m.pokemon.id)} alt={m.pokemon.name} width="40" height="40" />
                </th>
              ))}
              <th scope="col">Faibles</th>
              <th scope="col">Résistent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.type} className={r.net >= 2 ? "row-alert" : r.harmless ? "row-harmless" : ""} title={r.harmless ? "Pas de vraie attaque de ce type dans cette génération : ne compte pas" : undefined}>
                <th scope="row"><TypeBadge type={r.type} /></th>
                {r.mults.map((m, i) => <td key={i}><Mult value={m} /></td>)}
                <td className={r.weak ? "num bad" : "num"}>{r.weak}</td>
                <td className={r.resist ? "num good" : "num"}>{r.resist}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.some(r => r.harmless) && <p className="muted small">Grisés : types sans vraie attaque dans cette génération (Insecte, Spectre, Dragon en 1G), leurs faiblesses ne comptent pas.</p>}
      <p className="muted small">Le talent choisi pour chaque Pokémon est pris en compte (Lévitation, Absorb'Eau, Isograisse…).</p>
    </div>
  );
}

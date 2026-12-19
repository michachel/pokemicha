import { damageReport } from "../lib/analysis";
import { sprite } from "../lib/data";
import { TypeBadge } from "./ui";

const EFF_LABEL = { 0: "0", 0.25: "¼", 0.5: "½", 2: "2", 4: "4" };

function Cell({ best, highlight }) {
  if (!best) return <td className="dmg-cell muted">–</td>;
  const cls = best.eff === 0 ? "m-immune" : best.eff < 1 ? "m-resist-off" : best.eff > 1 ? "m-good" : "";
  return (
    <td className={`dmg-cell ${highlight ? "dmg-top" : ""}`}>
      <span className="move-chip" data-type={best.move.type} title={`${best.move.name} : puissance ${best.move.power}${best.stab ? ", bonus de type" : ""}, efficacité ×${best.eff}`}>
        {best.move.name}
      </span>
      <span className={`dmg-power ${cls}`}>
        {best.power}
        {best.eff !== 1 && <span className={`eff-tag ${best.eff > 1 ? "eff-up" : "eff-down"}`}>×{EFF_LABEL[best.eff] ?? best.eff}</span>}
      </span>
    </td>
  );
}

export default function CoverageView({ team, gen }) {
  const members = team.filter(Boolean);
  if (!members.length) return <p className="muted empty">Ajoute des Pokémon à ton équipe pour voir ce qu'elle touche efficacement.</p>;
  const rows = damageReport(team, gen);
  const missing = rows.filter(r => !r.per.some(b => b && b.eff >= 2));
  const noMoves = members.filter(m => !m.moves.some(x => x.power));

  return (
    <div>
      <p className="analysis-summary">
        {missing.length
          ? <>Aucune attaque super efficace contre : {missing.map(r => <TypeBadge key={r.type} type={r.type} small />)}</>
          : "Ton équipe a une attaque super efficace contre chaque type."}
      </p>
      <p className="muted small">
        Pour chaque type adverse, la meilleure des 4 attaques de chaque Pokémon. Le nombre est la puissance réelle :
        puissance de l'attaque × 1,5 si elle est du même type que le Pokémon × efficacité. Le choix tient aussi compte de la
        précision et de l'Attaque ou de l'Attaque Spéciale du Pokémon. Encadré en vert : le meilleur choix de l'équipe.
      </p>
      {noMoves.length > 0 && (
        <p className="muted small">Sans attaque offensive choisie : {noMoves.map(m => m.pokemon.name).join(", ")}.</p>
      )}
      <div className="matrix-wrap">
        <table className="matrix dmg">
          <thead>
            <tr>
              <th scope="col">Type adverse</th>
              {members.map((m, i) => (
                <th key={i} scope="col" title={m.pokemon.name}>
                  <img src={sprite(m.pokemon.id)} alt={m.pokemon.name} width="40" height="40" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.type} className={missing.includes(r) ? "row-alert" : ""}>
                <th scope="row"><TypeBadge type={r.type} /></th>
                {r.per.map((b, i) => <Cell key={i} best={b} highlight={i === r.top} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

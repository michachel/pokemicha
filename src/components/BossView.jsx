import { useState } from "react";
import { matchup } from "../lib/analysis";
import { sprite } from "../lib/data";
import { TypeBadge } from "./ui";

const EFF_LABEL = { 0: "0", 0.25: "¼", 0.5: "½", 2: "2", 4: "4" };
const ROLES = ["Champion d'arène", "Conseil des 4", "Maître", "Après la Ligue"];

function Eff({ value, danger }) {
  if (value === 1) return null;
  const label = EFF_LABEL[value] ?? (Number.isInteger(value) ? value : value.toFixed(2));
  const good = danger ? value < 1 : value > 1;
  return <span className={`eff-tag ${good ? "eff-up" : "eff-down"}`}>×{label}</span>;
}

export default function BossView({ bosses, team, gen, gameName }) {
  const [open, setOpen] = useState(null);
  if (!bosses.length) {
    return (
      <p className="muted empty">
        Les équipes des champions d'arène et du Conseil des 4 ne sont pas encore disponibles pour {gameName}.
        Pour l'instant, elles existent pour les jeux des générations 1 à 3 et pour Platine.
      </p>
    );
  }
  const members = team.filter(Boolean);
  return (
    <div className="bosses">
      {!members.length && <p className="analysis-summary">Ajoute des Pokémon à ton équipe pour voir comment elle s'en sort.</p>}
      <p className="muted small">
        Pour chaque adversaire : ta meilleure attaque contre lui (force de frappe, voir l'onglet Couverture) et ceux de tes
        Pokémon qu'il peut toucher fort avec ses attaques.
      </p>
      {ROLES.filter(r => bosses.some(b => b.role === r)).map(role => (
        <section key={role} className="boss-group">
          <h3>{role === "Champion d'arène" ? "Champions d'arène" : role}</h3>
          <ol className="boss-list">
            {bosses.map((b, i) => ({ b, i })).filter(({ b }) => b.role === role).map(({ b, i }) => {
              const rows = members.length ? b.team.map(foe => ({ foe, ...matchup(team, foe, gen) })) : [];
              const answered = rows.filter(r => r.best && r.best.eff >= 2).length;
              const danger = rows.reduce((n, r) => n + r.threats.filter(t => t.mult >= 2).length, 0);
              const isOpen = open === i;
              return (
                <li key={i} className={`boss ${isOpen ? "open" : ""}`}>
                  <button className="boss-head" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                    <span className="boss-name">{b.name}</span>
                    {b.note && <span className="muted small">{b.note}</span>}
                    <span className="boss-team">
                      {b.team.map((m, k) => <img key={k} src={sprite(m.id)} alt={m.name} title={`${m.name} niv. ${m.level}`} width="40" height="40" />)}
                    </span>
                    <span className="boss-level">Niv. {Math.max(...b.team.map(m => m.level))}</span>
                    {members.length > 0 && (
                      <span className={`boss-verdict ${answered === b.team.length ? "good" : answered === 0 ? "bad" : ""}`}>
                        Super efficace sur {answered}/{b.team.length}
                      </span>
                    )}
                  </button>
                  {isOpen && (
                    <div className="boss-body">
                      <table className="matrix boss-table">
                        <thead>
                          <tr><th>Adversaire</th><th>Ta meilleure attaque</th><th>Ses attaques</th><th>Tes Pokémon en danger</th></tr>
                        </thead>
                        <tbody>
                          {b.team.map((foe, k) => {
                            const r = rows[k];
                            return (
                              <tr key={k}>
                                <th scope="row">
                                  <div className="foe">
                                    <img src={sprite(foe.id)} alt="" width="56" height="56" />
                                    <div>
                                      <strong>{foe.name}</strong> <span className="muted">niv. {foe.level}</span>
                                      <div className="slot-types">{foe.types.map(t => <TypeBadge key={t} type={t} small />)}</div>
                                    </div>
                                  </div>
                                </th>
                                <td>
                                  {!r ? <span className="muted">–</span> : r.best ? (
                                    <div className="foe-answer">
                                      <img src={sprite(r.best.member.pokemon.id)} alt="" width="40" height="40" />
                                      <span>
                                        <strong>{r.best.member.pokemon.name}</strong> · {r.best.move.name}{" "}
                                        <span className="dmg-power inline">{Math.round(r.best.force)}</span> <Eff value={r.best.eff} />
                                      </span>
                                    </div>
                                  ) : <span className="muted">Aucune attaque offensive</span>}
                                </td>
                                <td className="small">
                                  {foe.moves.length
                                    ? foe.moves.map(m => <span key={m.id} className="move-chip inline-chip" data-type={m.type}>{m.name}</span>)
                                    : <span className="muted">Attaques non connues : on suppose des attaques de ses types</span>}
                                </td>
                                <td className="small">
                                  {!r ? "–" : r.threats.filter(t => t.mult >= 2).length === 0
                                    ? <span className="good-text">Personne</span>
                                    : r.threats.filter(t => t.mult >= 2).sort((a, c) => c.mult - a.mult).map(t => (
                                      <span key={t.slot} className="threat">
                                        {t.member.pokemon.name} <Eff value={t.mult} danger />{t.name ? ` (${t.name})` : ""}
                                      </span>
                                    ))}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {members.length > 0 && danger === 0 && <p className="good-text small">Aucun de ses Pokémon ne touche fort ton équipe.</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

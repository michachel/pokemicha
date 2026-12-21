import { useEffect, useRef } from "react";
import { artwork, sprite } from "../lib/data";
import { TypeBadge } from "./ui";
import { catchSteps, moveSources } from "../lib/wizard";
import { TeamTimeline, HmSummary } from "./TeamJourney";

// Guide de l'équipe (de 1 à 6 Pokémon) : où les capturer, comment ils évoluent,
// et où trouver chaque attaque du build (niveau, CT/CS). À garder sous la main pendant la partie.
export default function TeamGuide({ team, game, data, onClose }) {
  const dialog = useRef(null);
  useEffect(() => { const el = dialog.current; if (el && !el.open) { el.showModal(); el.focus(); } }, []);
  const members = team.filter(Boolean);
  return (
    <dialog ref={dialog} tabIndex={-1} className="editor guide-dialog" onClose={onClose} aria-label="Guide de mon équipe">
      <div className="editor-inner">
        <header className="guide-head">
          <div>
            <p className="brand">{game.name}</p>
            <h2>Le guide de mon équipe</h2>
          </div>
          <div className="guide-actions">
            <button className="ghost-button" onClick={() => window.print()}>Imprimer</button>
            <button className="close" onClick={onClose} aria-label="Fermer">×</button>
          </div>
        </header>
        <div className="guide-body">
          {!members.length && <p className="muted">Ajoute au moins un Pokémon à ton équipe pour avoir son guide.</p>}
          {members.map(m => (
            <article key={m.pokemon.id} className="guide-card">
              <header className="guide-card-head">
                <img src={artwork(m.pokemon.id)} alt="" width="88" height="88" onError={e => { e.currentTarget.src = sprite(m.pokemon.id); }} />
                <div>
                  <h3>{m.pokemon.name}</h3>
                  <span className="slot-types">{m.pokemon.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
                  {m.ability && <p className="muted small">Talent : {m.pokemon.abilities.find(a => a.id === m.ability)?.name}</p>}
                </div>
              </header>
              <h4>Comment l'avoir</h4>
              <ol className="guide-steps">
                {catchSteps(m.pokemon).map((s, k) => (
                  <li key={k}>
                    <img src={sprite(s.pokemon.id)} alt="" width="40" height="40" loading="lazy" />
                    <span>
                      <strong>{s.evolution ? `Évolue en ${s.pokemon.name}` : `Capturer ${s.pokemon.name}`}</strong>
                      {" : "}{s.text}{s.when ? `, ${s.when}` : ""}
                    </span>
                  </li>
                ))}
              </ol>
              <h4>Ses attaques</h4>
              {m.moves.length ? (
                <ul className="guide-moves">
                  {moveSources(m, game.gen).map(({ move, kind, text }) => (
                    <li key={move.id} data-kind={kind}>
                      <span className="move-chip" data-type={move.type}>{move.name}</span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted small">Aucune attaque choisie.</p>}
            </article>
          ))}
          {members.length > 0 && data && (
            <>
              <section className="guide-section">
                <h3>Les CS obligatoires</h3>
                <HmSummary data={data} game={game} team={members} />
              </section>
              {data.bosses?.length > 0 && (
                <section className="guide-section">
                  <h3>Au fil de l'aventure</h3>
                  <p className="muted small">Avant chaque champion : la forme de chacun et ses attaques à ce moment-là (celles du build en couleur, les provisoires en clair).</p>
                  <TeamTimeline team={members} bosses={data.bosses} gen={game.gen} open />
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

import { useState } from "react";
import { damageReport, bestMovesAgainst, boostFor } from "../lib/analysis";
import { uselessMoves, drawbackNote, tmLabel } from "../lib/team";
import { sprite } from "../lib/data";
import { LEVEL, TYPE_FR } from "../lib/types";
import { TypeBadge } from "./ui";

const VERDICT_LABEL = { safe: "Sans souci", valid: "Validé", neutral: "Neutre", missing: "Manque" };
const VERDICT_HELP = {
  safe: "Au moins 2 Pokémon le touchent en super efficace, et l'un d'eux résiste à ses attaques.",
  valid: "Au moins 2 Pokémon le touchent en super efficace.",
  neutral: "Un seul Pokémon le touche en super efficace.",
  missing: "Personne ne le touche en super efficace.",
};
const EFF_LABEL = { 0: "0", 0.25: "¼", 0.5: "½", 2: "2", 4: "4" };

function EffTag({ eff }) {
  if (eff === 1) return null;
  return <span className={`eff-tag ${eff > 1 ? "eff-up" : "eff-down"}`}>×{EFF_LABEL[eff] ?? eff}</span>;
}

function Cell({ best, boost, highlight, selected, onSelect }) {
  if (!best) return <td className="dmg-cell muted">–</td>;
  const cls = best.eff === 0 ? "m-immune" : best.eff < 1 ? "m-resist-off" : best.eff > 1 ? "m-good" : "";
  return (
    <td className={`dmg-cell ${highlight ? "dmg-top" : ""} ${selected ? "dmg-selected" : ""}`}>
      <button className="dmg-button" onClick={onSelect} aria-expanded={selected}
        title="Voir les meilleures attaques possibles contre ce type">
        <span className="move-chip" data-type={best.move.type}>{best.move.name}</span>
        <span className={`dmg-power ${cls}`}>{Math.round(best.force)}<EffTag eff={best.eff} /></span>
        {boost && best.force > 0 && (
          <span className="boosted" title={`Après une utilisation de ${boost.move.name}`}>
            {Math.round(best.force * boost.factor)} après {boost.move.name}
          </span>
        )}
      </button>
    </td>
  );
}

export default function CoverageView({ team, gen, onChange }) {
  const [selected, setSelected] = useState(null); // { slot, type }
  const members = team.map((m, slot) => (m ? { ...m, slot } : null)).filter(Boolean);
  if (!members.length) return <p className="muted empty">Ajoute des Pokémon à ton équipe pour voir ce qu'elle touche efficacement.</p>;
  const rows = damageReport(team, gen);
  const missing = rows.filter(r => !r.per.some(b => b && b.eff >= 2));
  const noMoves = members.filter(m => !m.moves.some(x => x.power));

  const pick = (slot, type) =>
    setSelected(selected?.slot === slot && selected?.type === type ? null : { slot, type });

  return (
    <div>
      <p className="analysis-summary">
        {missing.length
          ? <>Aucune attaque super efficace contre : {missing.map(r => <TypeBadge key={r.type} type={r.type} small />)}</>
          : "Ton équipe a une attaque super efficace contre chaque type."}
      </p>
      <p className="muted small">
        Pour chaque type adverse, la meilleure des 4 attaques de chaque Pokémon et sa force de frappe : puissance de
        l'attaque × Attaque (ou Attaque Spéciale) du Pokémon au niveau {LEVEL} ÷ 100 × 1,5 si l'attaque est de son type ×
        efficacité (sans regarder la précision ni les PP ; à dégâts presque égaux, l'attaque de son type passe devant). Encadré en vert : le meilleur choix de l'équipe. Clique sur une case pour voir les 5 meilleures
        attaques qu'il peut apprendre contre ce type. « Ne sert pas » : l'attaque n'est la meilleure contre aucun type, tu
        peux la remplacer sans rien perdre. Si le Pokémon a une attaque de boost (Danse Lames, Danse Draco…), la
        force après une utilisation est indiquée en dessous.
      </p>
      {noMoves.length > 0 && (
        <p className="muted small">Sans attaque offensive choisie : {noMoves.map(m => m.pokemon.name).join(", ")}.</p>
      )}
      <div className="matrix-wrap">
        <table className="matrix dmg">
          <thead>
            <tr>
              <th scope="col">Type adverse</th>
              <th scope="col">Bilan</th>
              {members.map(m => {
                // Une CS sert hors combat (Coupe, Surf…) : jamais « ne sert pas », sauf si un autre membre l'a déjà.
                const isHM = mv => /^CS/.test(tmLabel(mv.id) || "");
                const useless = uselessMoves(m.moves, m.pokemon, gen)
                  .map(u => ({ ...u, other: isHM(u) ? members.find(o => o.slot !== m.slot && o.moves.some(x => x.id === u.id)) : null }))
                  .filter(u => !isHM(u) || u.other);
                return (
                  <th key={m.slot} scope="col" title={m.pokemon.name}>
                    <img src={sprite(m.pokemon.id)} alt={m.pokemon.name} width="40" height="40" />
                    {useless.map(u => (
                      <span key={u.id} className="useless" title="Cette attaque n'est la meilleure option contre aucun type : tu peux la remplacer sans rien perdre.">
                        {u.other ? `${u.name} : déjà sur ${u.other.pokemon.name}` : `${u.name} ne sert pas`}
                      </span>
                    ))}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <Row key={r.type} r={r} members={members} gen={gen} missing={missing.includes(r)}
                selected={selected} pick={pick} onChange={onChange} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({ r, members, gen, missing, selected, pick, onChange }) {
  const open = selected?.type === r.type ? members.find(m => m.slot === selected.slot) : null;
  return (
    <>
      <tr className={missing ? "row-alert" : ""}>
        <th scope="row"><TypeBadge type={r.type} /></th>
        <td className={`cov-verdict cov-${r.verdict}`} title={VERDICT_HELP[r.verdict]}>{VERDICT_LABEL[r.verdict]}</td>
        {r.per.map((b, i) => (
          <Cell key={members[i].slot} best={b} boost={b && boostFor(members[i], b.cat, gen)} highlight={i === r.top}
            selected={open?.slot === members[i].slot} onSelect={() => pick(members[i].slot, r.type)} />
        ))}
      </tr>
      {open && (
        <tr className="dmg-detail">
          <td colSpan={members.length + 2}>
            <BestMoves member={open} type={r.type} gen={gen} current={r.per[members.indexOf(open)]}
              onUse={(newMove, oldMove) => {
                const moves = oldMove
                  ? open.moves.map(m => (m.id === oldMove.id ? newMove : m))
                  : [...open.moves, newMove].slice(0, 4);
                onChange(open.slot, { pokemon: open.pokemon, ability: open.ability, moves });
              }} />
          </td>
        </tr>
      )}
    </>
  );
}

function BestMoves({ member, type, gen, current, onUse }) {
  const list = bestMovesAgainst(member, type, gen, 5);
  return (
    <div className="best-moves">
      <p><strong>Meilleures attaques de {member.pokemon.name} contre le type {TYPE_FR[type]}</strong> <span className="muted small">(apprises par niveau jusqu’au niveau 60 ou par CT/CS ; classées en tenant compte de la précision et des attaques qui affaiblissent le lanceur)</span></p>
      {!list.length && <p className="muted">Aucune attaque offensive apprise dans ce jeu.</p>}
      <ol>
        {list.map(h => (
          <li key={h.move.id}>
            <span className="move-chip" data-type={h.move.type}>{h.move.name}</span>
            <span className="dmg-power">{Math.round(h.force)}<EffTag eff={h.eff} /></span>
            {(h.move.accuracy ?? 100) < 100 && (
              <span className="acc-note" title="Force × précision : ce qu'elle fait en moyenne, ratés compris">
                ≈ {Math.round(h.force * h.move.accuracy / 100)} en moyenne
              </span>
            )}
            {drawbackNote(h.move) && <span className="acc-note">attention : {drawbackNote(h.move)}</span>}
            <span className="muted small">
              {h.cat === "physical" ? "Physique" : "Spéciale"}, puissance {h.move.power}, précision{" "}
              {h.move.accuracy ? `${h.move.accuracy} %` : "—"}. Apprise : {h.how.join(", ")}
            </span>
            {h.known ? <span className="known">Déjà dans ses attaques</span> : (
              member.moves.length < 4
                ? <button className="add-button small" onClick={() => onUse(h.move, null)}>Ajouter</button>
                : current && <button className="add-button small" onClick={() => onUse(h.move, current.move)}>Remplacer {current.move.name}</button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

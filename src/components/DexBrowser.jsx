import { useMemo, useState } from "react";
import { sprite, STATUS } from "../lib/data";
import { typesOfGen, TYPE_FR } from "../lib/types";
import { TypeBadge, StatusBadge } from "./ui";

function summary(p) {
  const h = p.how;
  if (p.status === "trade") return `Évolution par échange : ${p.why}`;
  if (p.status === "exclusive") return `Seulement dans ${p.why}`;
  if (p.status === "unavailable") return "Événement, transfert ou absent du jeu";
  if (!h) return "";
  if (h.locations.length) return h.locations.slice(0, 3).map(([place, m]) => `${place} (${m})`).join(", ");
  if (h.evolution) return h.evolution;
  if (h.breeding) return `Œuf de ${h.breeding}`;
  return h.note || "Présent dans le Pokédex du jeu";
}

export default function DexBrowser({ game, pokemon, inTeam, teamFull, onAdd }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [show, setShow] = useState("ok");
  const [finalOnly, setFinalOnly] = useState(false);
  const [open, setOpen] = useState(null);

  const counts = useMemo(() => {
    const c = { ok: 0, trade: 0, exclusive: 0, unavailable: 0 };
    for (const p of pokemon) c[p.status]++;
    return c;
  }, [pokemon]);

  const q = query.trim().toLowerCase();
  const list = pokemon.filter(p =>
    (show === "all" || p.status === show) &&
    (!type || p.types.includes(type)) &&
    (!finalOnly || p.final) &&
    (!q || p.name.toLowerCase().includes(q) || String(p.dex) === q || String(p.species) === q));

  return (
    <div className="dex">
      <p className="dex-intro">
        <strong>{counts.ok}</strong> Pokémon obtenables en solo dans {game.name}
        {counts.exclusive > 0 && <>, {counts.exclusive} exclusifs à {game.counterpart}</>}
        {counts.trade > 0 && <>, {counts.trade} qui demandent un échange</>}.
      </p>
      <div className="filters">
        <input type="search" placeholder="Nom ou numéro" value={query} onChange={e => setQuery(e.target.value)}
          aria-label="Chercher un Pokémon" />
        <select value={type} onChange={e => setType(e.target.value)} aria-label="Type">
          <option value="">Tous les types</option>
          {typesOfGen(game.gen).map(t => <option key={t} value={t}>{TYPE_FR[t]}</option>)}
        </select>
        <select value={show} onChange={e => setShow(e.target.value)} aria-label="Disponibilité">
          <option value="ok">Obtenables en solo</option>
          {counts.exclusive > 0 && <option value="exclusive">{STATUS.exclusive.label}</option>}
          {counts.trade > 0 && <option value="trade">{STATUS.trade.label}</option>}
          {counts.unavailable > 0 && <option value="unavailable">{STATUS.unavailable.label}</option>}
          <option value="all">Tout le Pokédex</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={finalOnly} onChange={e => setFinalOnly(e.target.checked)} />
          Stades finaux uniquement
        </label>
      </div>

      <ul className="dex-list">
        {list.map(p => {
          const isOpen = open === p.id;
          const disabled = p.status !== "ok" || inTeam.has(p.id) || teamFull;
          return (
            <li key={p.id} className={`dex-row st-row-${p.status}`}>
              <span className="dex-num">{p.dex ? String(p.dex).padStart(3, "0") : "—"}</span>
              <img src={sprite(p.id)} alt="" width="56" height="56" loading="lazy" />
              <div className="dex-main">
                <button className="dex-name" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen}>
                  {p.name}
                </button>
                <span className="dex-types">{p.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
                <StatusBadge status={p.status} why={p.why} />
                {p.legendary && <span className="status-badge st-legend">Légendaire</span>}
                <span className="dex-how">{summary(p)}</span>
                {isOpen && p.how && p.how.locations.length > 3 && (
                  <span className="dex-how">{p.how.locations.slice(3).map(([pl, m]) => `${pl} (${m})`).join(", ")}</span>
                )}
              </div>
              <span className="dex-bst" title="Total des statistiques de base">{p.bst}</span>
              <button className="add-button" disabled={disabled} onClick={() => onAdd(p)}>
                {inTeam.has(p.id) ? "Dans l'équipe" : "Ajouter"}
              </button>
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="muted empty">Aucun Pokémon ne correspond à ces filtres.</p>}
    </div>
  );
}

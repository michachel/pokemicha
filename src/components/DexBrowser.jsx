import { useMemo, useState } from "react";
import { sprite } from "../lib/data";

const STATUS_ORDER = ["ok", "trade", "exclusive", "unavailable"];
const FILTER_LABEL = {
  ok: "Obtenables en solo",
  trade: "Évolutions par échange",
  exclusive: "Exclusifs à l'autre version",
  unavailable: "Non obtenables dans ce jeu",
};
const SHOWN_KEY = "pokebuilder:filtres";
const DEFAULT_SHOWN = { ok: true, legendary: true, mythical: true, mega: false };
function loadShown() {
  try { return { ...DEFAULT_SHOWN, ...JSON.parse(localStorage.getItem(SHOWN_KEY)) }; } catch { return DEFAULT_SHOWN; }
}
import { typesOfGen, TYPE_FR } from "../lib/types";
import { TypeBadge, StatusBadge, Grade } from "./ui";
import { soloRating, whenText } from "../lib/rating";

const earlyKey = r => r ? (r.badges ?? 99) * 1000 + (r.start ?? 999) : 1e9;
import Compare from "./Compare";
import { usePrefs, setPref, challengeFilter, isNew } from "../lib/prefs";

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
  const [shown, setShown] = useState(loadShown);
  function toggleStatus(status) {
    const next = { ...shown, [status]: !shown[status] };
    setShown(next);
    try { localStorage.setItem(SHOWN_KEY, JSON.stringify(next)); } catch { /* stockage indisponible */ }
  }
  const [finalOnly, setFinalOnly] = useState(false);
  const { challenge } = usePrefs();
  const inChallenge = challengeFilter(game, challenge);
  const toggleChallenge = k => setPref("challenge", { ...challenge, [k]: !challenge[k] });
  const [open, setOpen] = useState(null);
  const [order, setOrder] = useState("dex");
  const [compare, setCompare] = useState([]);
  const ratings = useMemo(() => new Map(pokemon.map(p => [p.id, soloRating(p, game.gen)])), [pokemon, game.gen]);
  const toggleCompare = p => setCompare(c => c.includes(p) ? c.filter(x => x !== p) : c.length >= 3 ? c : [...c, p]);

  const counts = useMemo(() => {
    const c = { ok: 0, trade: 0, exclusive: 0, unavailable: 0 };
    for (const p of pokemon) {
      if (p.mega) { c.mega = (c.mega || 0) + 1; if (shown.mega && p.status === "ok" && isNew(game, p)) c.genOnly = (c.genOnly || 0) + 1; continue; }
      c[p.status]++;
      if (p.legendary) c.legendary = (c.legendary || 0) + 1;
      if (p.mythical) c.mythical = (c.mythical || 0) + 1;
      if (p.status === "ok" && p.versionExclusive) c.versionOnly = (c.versionOnly || 0) + 1;
      if (p.status === "ok" && isNew(game, p)) c.genOnly = (c.genOnly || 0) + 1;
    }
    return c;
  }, [pokemon, game, shown.mega]);

  const q = query.trim().toLowerCase();
  const list = pokemon.filter(p =>
    shown[p.status] && inChallenge(p) &&
    (shown.legendary || !p.legendary) &&
    (shown.mythical || !p.mythical) &&
    (shown.mega || !p.mega) &&
    (!type || p.types.includes(type)) &&
    (!finalOnly || p.final) &&
    (!q || p.name.toLowerCase().includes(q) || String(p.dex) === q || String(p.species) === q));
  if (order === "grade") list.sort((a, b) => (ratings.get(b.id)?.total ?? -1) - (ratings.get(a.id)?.total ?? -1) || b.bst - a.bst);
  if (order === "early") list.sort((a, b) => earlyKey(ratings.get(a.id)) - earlyKey(ratings.get(b.id)) || b.bst - a.bst);
  if (order === "bst") list.sort((a, b) => b.bst - a.bst);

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
        <select value={order} onChange={e => setOrder(e.target.value)} aria-label="Ordre">
          <option value="dex">Ordre du Pokédex</option>
          <option value="grade">Meilleure note solo</option>
          <option value="early">Obtenables le plus tôt</option>
          <option value="bst">Meilleures statistiques</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={finalOnly} onChange={e => setFinalOnly(e.target.checked)} />
          Seulement les stades finaux
        </label>
      </div>
      <fieldset className="status-filters">
        <legend>Afficher</legend>
        {STATUS_ORDER.filter(st => st === "ok" || counts[st] > 0).map(st => (
          <label key={st} className={`check status-check sc-${st}`}>
            <input type="checkbox" checked={!!shown[st]} onChange={() => toggleStatus(st)} />
            {st === "exclusive" && game.counterpart ? `Exclusifs à ${game.counterpart}` : FILTER_LABEL[st]}
            <span className="muted">({counts[st]})</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="status-filters">
        <legend>Inclure</legend>
        {[["legendary", "Légendaires"], ["mythical", "Fabuleux"], ...(game.megas ? [["mega", "Méga-Évolutions"]] : [])]
          .filter(([k]) => counts[k] > 0)
          .map(([k, label]) => (
            <label key={k} className="check">
              <input type="checkbox" checked={!!shown[k]} onChange={() => toggleStatus(k)} />
              {label} <span className="muted">({counts[k]})</span>
            </label>
          ))}
      </fieldset>

      <fieldset className="status-filters">
        <legend>Défi</legend>
        {[
          ...(game.counterpart ? [["versionOnly", `Seulement les exclusifs à ${game.name}`]] : []),
          ["genOnly", `Seulement les nouveautés : Pokémon de la ${game.native === 1 ? "1re" : `${game.native}e`} génération et formes apparues dans ${game.name}`],
        ].filter(([k]) => counts[k] > 0).map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={!!challenge[k]} onChange={() => toggleChallenge(k)} />
            {label} <span className="muted">({counts[k]})</span>
          </label>
        ))}
        {(challenge.versionOnly || challenge.genOnly) && <span className="muted small">Les suggestions suivent aussi ce défi.</span>}
      </fieldset>

      {compare.length > 0 && <Compare list={compare} gen={game.gen} onRemove={toggleCompare} onClear={() => setCompare([])} />}
      <ul className="dex-list">
        {list.map(p => {
          const isOpen = open === p.id;
          const disabled = inTeam.has(p.id) || teamFull;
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
                {p.mythical && <span className="status-badge st-legend">Fabuleux</span>}
                {p.mega && <span className="status-badge st-mega">Méga</span>}
                <Grade rating={ratings.get(p.id)} />
                {whenText(ratings.get(p.id)) && (
                  <span className="avail">{whenText(ratings.get(p.id))}{ratings.get(p.id).startFrom && ` (${ratings.get(p.id).startFrom})`}</span>
                )}
                <label className="check compare-check">
                  <input type="checkbox" checked={compare.includes(p)} onChange={() => toggleCompare(p)}
                    disabled={!compare.includes(p) && compare.length >= 3} />
                  Comparer
                </label>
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

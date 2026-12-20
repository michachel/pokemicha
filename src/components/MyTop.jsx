import { useEffect, useMemo, useRef, useState } from "react";
import { sprite, artwork } from "../lib/data";
import { TYPE_FR, TYPE_COLORS } from "../lib/types";
import { TypeBadge, inkOn } from "./ui";

// « Mon top » : son Pokémon préféré par type, son légendaire et son préféré de tous, pour chaque génération.
// Les choix restent dans ce navigateur.
const KEY = "pokebuilder:top";
const GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const TYPES = Object.keys(TYPE_FR);
const LEGEND = "legend";
const genLabel = g => (g === 1 ? "1re génération" : `${g}e génération`);

function loadTop() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export default function MyTop({ onLeave }) {
  const [all, setAll] = useState(null);
  const [error, setError] = useState(null);
  const [top, setTop] = useState(loadTop);
  const [gen, setGen] = useState(1);
  const [picking, setPicking] = useState(null); // un type, LEGEND ou "best"

  useEffect(() => {
    fetch((import.meta.env?.BASE_URL ?? "/") + "data/top.json")
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(rows => setAll(rows.map(([id, name, types, rank, g]) => ({ id, name, types, legendary: rank > 0, mythical: rank === 2, gen: g }))))
      .catch(e => setError(String(e.message || e)));
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(top)); } catch { /* stockage bloqué */ } }, [top]);
  useEffect(() => { document.title = "Mon top · PokéBuilder"; }, []);

  const byId = useMemo(() => new Map((all || []).map(p => [p.id, p])), [all]);
  const ofGen = useMemo(() => (all || []).filter(p => p.gen === gen), [all, gen]);
  // Types présents dans la génération (hors légendaires) : pas de case vide sans candidat.
  const slots = useMemo(() => TYPES.filter(t => ofGen.some(p => !p.legendary && p.types.includes(t))), [ofGen]);
  const mine = top[gen] || {};
  const set = (slot, id) => setTop(t => {
    const g = { ...(t[gen] || {}), [slot]: id };
    if (id == null) delete g[slot];
    // Le préféré de tous doit rester un des favoris choisis.
    const picks = Object.entries(g).filter(([k]) => k !== "best").map(([, v]) => v);
    if (g.best != null && !picks.includes(g.best)) delete g.best;
    return { ...t, [gen]: g };
  });

  const candidates = picking === LEGEND ? ofGen.filter(p => p.legendary)
    : picking === "best" ? [...new Set(Object.entries(mine).filter(([k]) => k !== "best").map(([, v]) => v))].map(id => byId.get(id)).filter(Boolean)
    : picking ? ofGen.filter(p => !p.legendary && p.types.includes(picking)) : [];
  const picked = Object.entries(mine).filter(([k]) => k !== "best").length;
  const best = byId.get(mine.best);

  if (error) return <p className="page-message">La liste des Pokémon n'a pas pu être chargée ({error}). Recharge la page.</p>;
  return (
    <div className="mytop">
      <header className="mytop-head">
        <button className="link-button" onClick={onLeave}>← Choisir une version</button>
        <h1>Mon top</h1>
        <p className="lede">Pour chaque génération : ton préféré de chaque type, ton légendaire ou fabuleux, puis ton préféré parmi tous ces favoris.</p>
      </header>

      <nav className="mytop-gens" aria-label="Génération">
        {GENS.map(g => {
          const champ = byId.get(top[g]?.best);
          return (
            <button key={g} className={`gen-tab${g === gen ? " on" : ""}`} aria-pressed={g === gen} onClick={() => setGen(g)}>
              {champ ? <img src={sprite(champ.id)} alt="" width="48" height="48" /> : <span className="gen-num">{g}</span>}
              <span>{genLabel(g)}</span>
            </button>
          );
        })}
      </nav>

      {!all ? <p className="page-message">Chargement…</p> : (
        <>
          <section className={`mytop-best${best ? " has" : ""}`}>
            <div>
              <h2>Mon préféré de la {genLabel(gen)}</h2>
              <p className="muted">
                {picked === 0 ? "Choisis d'abord tes favoris ci-dessous." : best ? best.name : `À choisir parmi tes ${picked} favoris.`}
              </p>
              <button className="ghost-button" disabled={picked === 0} onClick={() => setPicking("best")}>
                {best ? "Changer" : "Choisir mon préféré"}
              </button>
            </div>
            {best && <img src={artwork(best.id)} alt={best.name} width="200" height="200" />}
          </section>

          <div className="mytop-grid">
            {[...slots, LEGEND].map(slot => {
              const p = byId.get(mine[slot]);
              const color = slot === LEGEND ? "#b8902a" : TYPE_COLORS[slot];
              return (
                <button key={slot} className={`top-slot${p ? " filled" : ""}${mine.best != null && mine.best === mine[slot] ? " champion" : ""}`}
                  style={{ "--t": color, "--t-ink": inkOn(color) }} onClick={() => setPicking(slot)}>
                  <span className="top-slot-label">{slot === LEGEND ? "Légendaire ou fabuleux" : TYPE_FR[slot]}</span>
                  {p ? <img src={sprite(p.id)} alt="" width="96" height="96" loading="lazy" /> : <span className="top-slot-empty">+</span>}
                  <span className="top-slot-name">{p ? p.name : "Choisir"}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {picking && (
        <Chooser
          title={picking === "best" ? `Mon préféré de la ${genLabel(gen)}` : picking === LEGEND ? `Légendaire ou fabuleux, ${genLabel(gen)}` : `Type ${TYPE_FR[picking]}, ${genLabel(gen)}`}
          list={candidates}
          current={mine[picking]}
          onPick={id => { set(picking, id); setPicking(null); }}
          onClear={mine[picking] != null ? () => { set(picking, null); setPicking(null); } : null}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}

function Chooser({ title, list, current, onPick, onClear, onClose }) {
  const dialog = useRef(null);
  const [q, setQ] = useState("");
  useEffect(() => { const el = dialog.current; if (el && !el.open) el.showModal(); }, []);
  const shown = list.filter(p => !q || p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <dialog ref={dialog} className="editor chooser" onClose={onClose} onClick={e => e.target === dialog.current && onClose()}>
      <div className="editor-inner">
        <header className="chooser-head">
          <h2>{title}</h2>
          <input type="search" placeholder="Chercher un Pokémon" value={q} onChange={e => setQ(e.target.value)} aria-label="Chercher un Pokémon" />
          {onClear && <button className="link-button" onClick={onClear}>Retirer mon choix</button>}
          <button className="link-button" onClick={onClose}>Fermer</button>
        </header>
        <div className="chooser-grid">
          {shown.map(p => (
            <button key={p.id} className={`chooser-item${p.id === current ? " on" : ""}`} aria-pressed={p.id === current} onClick={() => onPick(p.id)}>
              <img src={sprite(p.id)} alt="" width="96" height="96" loading="lazy" />
              <span className="chooser-name">{p.name}</span>
              <span className="chooser-types">{p.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
            </button>
          ))}
          {!shown.length && <p className="muted">Aucun Pokémon ne correspond.</p>}
        </div>
      </div>
    </dialog>
  );
}

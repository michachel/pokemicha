import { useEffect, useMemo, useRef, useState } from "react";
import { sprite, artwork } from "../lib/data";
import { TYPE_FR, TYPE_COLORS } from "../lib/types";
import { TypeBadge, inkOn } from "./ui";
import { drawTopImage } from "../lib/topImage";
import { BACKDROPS, REGIONS, backdropURL } from "../lib/backdrops";
import { regionOfGen } from "../lib/pixelScene";
import PixelBackground from "./PixelBackground";
import SceneParade from "./SceneParade";
import ExportReveal from "./ExportReveal";

// « Mon top » : pour chaque génération, son préféré par type, son légendaire, sa Méga-Évolution, son Gigamax,
// sa Chimère, puis son préféré de la génération ; et un podium toutes générations. Les choix restent dans ce navigateur.
const KEY = "pokebuilder:top";
const GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const TYPES = Object.keys(TYPE_FR);
const ALL = "all";
export const genLabel = g => (g === 1 ? "1re génération" : `${g}e génération`);

// Sections spéciales (une case chacune), en plus des types.
export const SPECIAL = {
  legend: { label: "Légendaire", color: "#b8902a", test: p => p.rank === 1 && !/mega|primal|gmax/.test(p.kind) },
  // Trios et groupes : les 3 oiseaux, les 3 chiens, les Regi, les Tokos, les Trésors du Fléau…
  sublegend: { label: "Légendaire mineur", color: "#8a7a3a", test: p => p.rank === 5 && !/mega|primal|gmax/.test(p.kind) },
  mythical: { label: "Fabuleux", color: "#d0679d", test: p => p.rank === 2 && !/mega|primal|gmax/.test(p.kind) },
  mega: { label: "Méga-Évolution", color: "#7b3fa0", test: p => p.kind === "mega" },
  // Primo-Résurgence : Kyogre et Groudon avec leur Orbe, pas de Méga-Gemme ni de bracelet.
  primal: { label: "Primo-Résurgence", color: "#1d7a74", test: p => p.kind === "primal" },
  gmax: { label: "Gigamax", color: "#c0264a", test: p => p.kind === "gmax" },
  ub: { label: "Chimère", color: "#2b5fa8", test: p => p.rank === 3 && !/mega|primal|gmax/.test(p.kind) },
  paradox: { label: "Paradoxe", color: "#5b4a8a", test: p => p.rank === 4 && !/mega|primal|gmax/.test(p.kind) },
};
// Candidats d'un type : ni légendaire, ni Chimère, ni Méga, ni Gigamax (ils ont leur propre case).
const inType = (p, t) => p.rank === 0 && (p.kind === "" || p.kind === "form") && p.types.includes(t);
export const slotLabel = s => SPECIAL[s]?.label ?? TYPE_FR[s];
export const slotColor = s => SPECIAL[s]?.color ?? TYPE_COLORS[s];
const PLACES = ["1er", "2e", "3e"];
// 2e choix facultatif d'un type (Micha) : rangé sous la clé « type~2 », il ne compte pas pour le préféré de la génération.
export const SECOND = "~2";
const isSecond = k => k.endsWith(SECOND);

function loadTop() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export default function MyTop({ onLeave }) {
  const [all, setAll] = useState(null);
  const [error, setError] = useState(null);
  const [top, setTop] = useState(loadTop);
  const [gen, setGen] = useState(1);
  const [picking, setPicking] = useState(null); // un type, une section spéciale, "best" ou "podium:0..2"
  const [imageState, setImageState] = useState(null);

  useEffect(() => {
    fetch((import.meta.env?.BASE_URL ?? "/") + "data/top.json")
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(rows => setAll(rows.map(([id, name, types, rank, g, kind, shape, spGen]) => ({ id, name, types, rank, gen: g, kind: kind || "", shape: shape || 0, spGen: spGen || g }))))
      .catch(e => setError(String(e.message || e)));
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(top)); } catch { /* stockage bloqué */ } }, [top]);
  useEffect(() => { document.title = "Mon top · PokéBuilder"; }, []);

  const byId = useMemo(() => new Map((all || []).map(p => [p.id, p])), [all]);
  // Ancien choix « Légendaire ou fabuleux » qui est un fabuleux (Mew…) : il passe dans la case Fabuleux.
  useEffect(() => {
    if (!all) return;
    setTop(t => {
      let changed = false;
      const next = { ...t };
      for (const g of GENS) {
        const id = t[g]?.legend;
        // Ancien légendaire devenu fabuleux ou légendaire mineur : on le range dans la bonne case.
        const to = id == null ? null : byId.get(id)?.rank === 2 ? "mythical" : byId.get(id)?.rank === 5 ? "sublegend" : null;
        if (to && t[g][to] == null) {
          next[g] = { ...t[g], [to]: id };
          delete next[g].legend;
          changed = true;
        }
      }
      return changed ? next : t;
    });
  }, [all, byId]);
  const slotsOf = useMemo(() => {
    const out = {};
    for (const g of GENS) {
      const list = (all || []).filter(p => p.gen === g);
      out[g] = {
        list,
        slots: [
          ...TYPES.filter(t => list.some(p => inType(p, t))),
          ...Object.keys(SPECIAL).filter(k => list.some(SPECIAL[k].test)),
        ],
      };
    }
    return out;
  }, [all]);

  const NOT_PICK = new Set(["best", "bg"]);
  // Seulement les choix visibles : une case de cette génération, avec un Pokémon de cette génération. Un ancien choix
  // resté en mémoire d'une version précédente du site (Micha : Primo-Groudon en 3G) ne compte plus.
  const picksOf = g => Object.entries(top[g] || {})
    .filter(([k, v]) => !NOT_PICK.has(k) && !isSecond(k) && slotsOf[g]?.slots.includes(k) && byId.get(v)?.gen === g)
    .map(([, v]) => v);
  // Le podium se fait entre les préférés de chaque génération.
  const bestOf = g => (top[g]?.best != null && picksOf(g).includes(top[g].best) ? top[g].best : null);
  const allPicks = [...new Set(GENS.map(bestOf).filter(id => id != null))];
  // Une place dont le Pokémon n'est plus le préféré de sa génération redevient libre.
  const podium = (top[ALL]?.podium || []).map(id => (allPicks.includes(id) ? id : null));
  const anyPick = GENS.some(g => picksOf(g).length);

  const setGenSlot = (slot, id) => setTop(t => {
    const g = { ...(t[gen] || {}), [slot]: id };
    if (id == null) delete g[slot];
    const second = slot + SECOND;
    // Premier choix retiré : le 2e choix prend sa place. Premier choix = ancien 2e choix : le 2e choix se libère.
    if (!isSecond(slot) && (id == null || g[second] === id)) {
      if (id == null && g[second] != null) g[slot] = g[second];
      delete g[second];
    }
    const picks = Object.entries(g).filter(([k]) => k !== "best" && k !== "bg" && !isSecond(k)).map(([, v]) => v);
    if (g.best != null && !picks.includes(g.best)) delete g.best;
    return { ...t, [gen]: g };
  });
  const setPodium = (i, id) => setTop(t => {
    const p = [...(t[ALL]?.podium || [])];
    // Un même Pokémon ne peut pas être à deux places.
    for (let j = 0; j < 3; j++) if (p[j] === id) p[j] = null;
    p[i] = id;
    return { ...t, [ALL]: { ...(t[ALL] || {}), podium: p } };
  });

  let candidates = [], title = "", current = null, onPick = null, onClear = null;
  if (picking?.startsWith("podium:")) {
    const i = Number(picking.slice(7));
    candidates = allPicks.map(id => byId.get(id)).filter(Boolean);
    title = `Mon podium, ${PLACES[i]} place`;
    current = podium[i];
    onPick = id => setPodium(i, id);
    onClear = current != null ? () => setPodium(i, null) : null;
  } else if (picking) {
    const { list } = slotsOf[gen];
    const mineNow = top[gen] || {};
    const base = isSecond(picking) ? picking.slice(0, -SECOND.length) : picking;
    candidates = picking === "best" ? [...new Set(picksOf(gen))].map(id => byId.get(id)).filter(Boolean)
      : SPECIAL[base] ? list.filter(SPECIAL[base].test)
      : list.filter(p => inType(p, base) && !(isSecond(picking) && p.id === mineNow[base]));
    title = picking === "best" ? `Mon préféré de la ${genLabel(gen)}`
      : isSecond(picking) ? `${slotLabel(base)}, 2e choix, ${genLabel(gen)}` : `${slotLabel(picking)}, ${genLabel(gen)}`;
    current = mineNow[picking];
    onPick = id => setGenSlot(picking, id);
    onClear = current != null ? () => setGenSlot(picking, null) : null;
  }

  const [reveal, setReveal] = useState(null); // { url } une fois l'image prête
  const makeImage = async () => {
    setImageState("busy");
    try {
      // L'image ne montre que les choix visibles (pas les anciens choix restés en mémoire).
      const shown = { ...top };
      for (const g of GENS) {
        if (!top[g]) continue;
        shown[g] = Object.fromEntries(Object.entries(top[g]).filter(([k, v]) => k === "bg"
          || (k === "best" ? v === bestOf(g) : picksOf(g).includes(isSecond(k) ? top[g][k.slice(0, -SECOND.length)] : v))));
      }
      const url = await drawTopImage({ top: shown, byId, gens: GENS.map(g => ({ gen: g, slots: slotsOf[g].slots })), podium });
      setReveal({ url, scene: scene === "none" ? "kanto" : scene, podium: [0, 1, 2].map(i => byId.get(podium[i]) || null) });
      setImageState(null);
    } catch (e) {
      setImageState(`L'image n'a pas pu être créée (${e.message}). Réessaie.`);
    }
  };

  if (error) return <p className="page-message">La liste des Pokémon n'a pas pu être chargée ({error}). Recharge la page.</p>;
  const mine = gen === ALL ? {} : top[gen] || {};
  const best = gen === ALL ? null : byId.get(bestOf(gen));
  const picked = gen === ALL ? 0 : picksOf(gen).length;
  // Fond animé de la page : celui choisi ici, ou par défaut le fond du préféré de la génération affichée.
  const favorites = [...new Set(GENS.flatMap(picksOf))].map(id => byId.get(id)).filter(Boolean);
  const sceneChoice = top[ALL]?.scene || "auto";
  const sceneGen = gen === ALL ? byId.get(podium[0])?.gen : gen;
  const genBg = top[sceneGen]?.bg;
  const scene = sceneChoice === "auto" ? (genBg && genBg !== "none" ? genBg : regionOfGen(sceneGen) || "kanto") : sceneChoice;
  const sceneType = (gen === ALL ? byId.get(podium[0]) : best)?.types[0];
  const setScene = v => setTop(t => ({ ...t, [ALL]: { ...(t[ALL] || {}), scene: v } }));
  return (
    <div className={`mytop${scene !== "none" ? " with-scene" : ""}`}>
      {scene !== "none" && <PixelBackground kind={scene} type={sceneType} />}
      {scene !== "none" && <SceneParade kind={scene} type={sceneType} pool={all} favorites={favorites} />}
      <header className="mytop-head">
        <div className="mytop-topbar">
          <button className="link-button" onClick={onLeave}>← Choisir une version</button>
          <label className="backdrop-choice">
            Fond de la page
            <select value={sceneChoice} onChange={e => setScene(e.target.value)}>
              <option value="auto">Automatique</option>
              <option value="none">Aucun</option>
              <optgroup label="Régions">
                {Object.entries(REGIONS).map(([k, [g, v]]) => <option key={k} value={k}>{v} ({g}G)</option>)}
              </optgroup>
              <optgroup label="Décors">
                {Object.entries(BACKDROPS).filter(([k]) => k !== "none").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </optgroup>
            </select>
          </label>
        </div>
        <h1>Mon top</h1>
        <p className="lede">Pour chaque génération : ton préféré de chaque type, ton légendaire, ton légendaire mineur (trios, chiens…), ton fabuleux, ta Méga-Évolution, ta Primo-Résurgence, ton Gigamax, ta Chimère et ton Paradoxe, puis ton préféré parmi tous ces favoris. Et à la fin, ton podium.</p>
      </header>

      <nav className="mytop-gens" aria-label="Génération">
        {GENS.map(g => {
          const champ = byId.get(bestOf(g));
          return (
            <button key={g} className={`gen-tab${g === gen ? " on" : ""}`} aria-pressed={g === gen} onClick={() => setGen(g)}>
              {champ ? <Sprite p={champ} size={48} /> : <span className="gen-num">{g}</span>}
              <span>{genLabel(g)}</span>
            </button>
          );
        })}
        <button className={`gen-tab podium-tab${gen === ALL ? " on" : ""}`} aria-pressed={gen === ALL} onClick={() => setGen(ALL)}>
          <span className="gen-num">★</span><span>Podium</span>
        </button>
      </nav>

      {!all ? <p className="page-message">Chargement…</p> : gen === ALL ? (
        <section className="podium-page">
          <h2>Mon podium, toutes générations</h2>
          <p className="muted">{allPicks.length ? `À choisir parmi tes préférés de chaque génération (${allPicks.length} pour l'instant).` : "Choisis d'abord ton préféré dans au moins une génération."}</p>
          <div className="podium">
            {[1, 0, 2].map(i => {
              const p = byId.get(podium[i]);
              return (
                <button key={i} className={`podium-step step-${i + 1}`} disabled={!allPicks.length} onClick={() => setPicking(`podium:${i}`)}>
                  {p ? <img src={artwork(p.id)} alt="" width="160" height="160" onError={e => { e.currentTarget.src = sprite(p.id); }} /> : <span className="top-slot-empty">+</span>}
                  <span className="podium-name">{p ? p.name : "Choisir"}</span>
                  <span className="podium-place">{PLACES[i]}</span>
                </button>
              );
            })}
          </div>
          <div className="image-export">
            <button className="ghost-button" onClick={makeImage} disabled={!anyPick || imageState === "busy"}>
              {imageState === "busy" ? "Création de l'image…" : "Télécharger l'image de ma sélection"}
            </button>
            <span className="muted small">
              {imageState && imageState !== "busy" && imageState !== "done" ? imageState : "Une image en paysage, sur une seule page : ton podium et tous tes favoris, génération par génération."}
            </span>
          </div>
        </section>
      ) : (
        <>
          <section className={`mytop-best${best ? " has" : ""}`}>
            <div>
              <h2>Mon préféré de la {genLabel(gen)}</h2>
              <p className="muted">
                {picked === 0 ? "Choisis d'abord tes favoris ci-dessous." : best ? best.name : `À choisir parmi tes ${picked} favoris.`}
              </p>
              <div className="best-actions">
                <button className="ghost-button" disabled={picked === 0} onClick={() => setPicking("best")}>
                  {best ? "Changer" : "Choisir mon préféré"}
                </button>
                {best && (
                  <label className="backdrop-choice">
                    Fond
                    <select value={mine.bg || "none"} onChange={e => setTop(t => ({ ...t, [gen]: { ...(t[gen] || {}), bg: e.target.value } }))}>
                      <option value="none">Aucun</option>
                      <optgroup label="Régions">
                        {Object.entries(REGIONS).map(([k, [g, v]]) => <option key={k} value={k}>{v} ({g}G)</option>)}
                      </optgroup>
                      <optgroup label="Décors">
                        {Object.entries(BACKDROPS).filter(([k]) => k !== "none").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </optgroup>
                    </select>
                  </label>
                )}
              </div>
            </div>
            {best && (
              <div className={`best-stage${mine.bg && mine.bg !== "none" ? " with-bg" : ""}`}
                style={backdropURL(mine.bg, best.types[0]) ? { backgroundImage: `url(${backdropURL(mine.bg, best.types[0])})` } : undefined}>
                <img src={artwork(best.id)} alt={best.name} width="200" height="200" onError={e => { e.currentTarget.src = sprite(best.id); }} />
              </div>
            )}
          </section>

          <div className="mytop-grid">
            {slotsOf[gen].slots.map(slot => {
              const p = byId.get(mine[slot]);
              const color = slotColor(slot);
              const p2 = byId.get(mine[slot + SECOND]);
              return (
                <div key={slot} className={`top-slot${p ? " filled" : ""}${SPECIAL[slot] ? " special" : ""}${best && best.id === mine[slot] ? " champion" : ""}`}
                  style={{ "--t": color, "--t-ink": inkOn(color) }}>
                  <button className="top-slot-main" onClick={() => setPicking(slot)}>
                    <span className="top-slot-label">{slotLabel(slot)}</span>
                    {p ? <Sprite p={p} size={96} /> : <span className="top-slot-empty">+</span>}
                    <span className="top-slot-name">{p ? p.name : "Choisir"}</span>
                  </button>
                  {p && !SPECIAL[slot] && (
                    <button className={`top-slot-second${p2 ? " on" : ""}`} onClick={() => setPicking(slot + SECOND)}
                      aria-label={p2 ? `2e choix ${slotLabel(slot)} : ${p2.name}, changer` : `Ajouter un 2e choix ${slotLabel(slot)}`}>
                      {p2 ? <><Sprite p={p2} size={40} /><span>{p2.name}</span></> : <span>+ 2e choix</span>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {reveal && <ExportReveal {...reveal} onClose={() => setReveal(null)} />}

      {picking && (
        <Chooser title={title} list={candidates} current={current}
          onPick={id => { onPick(id); setPicking(null); }}
          onClear={onClear && (() => { onClear(); setPicking(null); })}
          onClose={() => setPicking(null)} />
      )}
    </div>
  );
}

// Image du Pokémon ; si elle manque (formes très récentes), on affiche son initiale.
function Sprite({ p, size }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="sprite-missing" style={{ width: size, height: size }}>{p.name.slice(0, 1)}</span>;
  return <img src={sprite(p.id)} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)} />;
}

function Chooser({ title, list, current, onPick, onClear, onClose }) {
  const dialog = useRef(null);
  const [q, setQ] = useState("");
  // La fenêtre prend le focus elle-même, pas la recherche : sur téléphone, le clavier ne s'ouvre pas tout seul.
  useEffect(() => { const el = dialog.current; if (el && !el.open) { el.showModal(); el.focus(); } }, []);
  const shown = list.filter(p => !q || p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <dialog ref={dialog} tabIndex={-1} className="editor chooser" onClose={onClose} onClick={e => e.target === dialog.current && onClose()}>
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
              <Sprite p={p} size={96} />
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

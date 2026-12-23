import { RULES } from "../lib/rules";
import { useEffect, useMemo, useState } from "react";
import { useGameData, artwork, sprite } from "../lib/data";
import { setGameContext, saveTeam } from "../lib/team";
import { soloRating, whenText } from "../lib/rating";
import { STYLES, alternatives, reasonFor, candidates, finalOf, memberOf, requiredHMs, finalizeTeam, seedTeam, nextChoices, fillTeam } from "../lib/wizard";
import { TeamTimeline, HmSummary } from "./TeamJourney";
import { TypeBadge, Grade, inkOn } from "./ui";
import TeamGuide from "./TeamGuide";
import { changedRules, saveMyRules } from "../lib/rules";

// Favoris de « Mon top » (toutes générations), pour le style « Mes chouchous d'abord ».
function topFavorites() {
  try {
    const top = JSON.parse(localStorage.getItem("pokebuilder:top")) || {};
    const ids = new Set();
    for (const [k, g] of Object.entries(top)) {
      if (!/^\d+$/.test(k)) continue;
      for (const [slot, id] of Object.entries(g || {})) if (slot !== "bg" && typeof id === "number") ids.add(id);
    }
    return ids;
  } catch { return new Set(); }
}

const STEPS = ["Version", "Starter", "Style", "Envies", "Équipe"];

export default function Wizard({ game, onLeave, onExpert }) {
  const { loading, data, error } = useGameData(game.id);
  const groups = (game.starters || []).filter(g => g.length);
  const [step, setStep] = useState(groups.length ? 1 : 2);
  const [starters, setStarters] = useState([]);
  const [style, setStyle] = useState(null);
  const [favFirst, setFavFirst] = useState(false);
  const [legendary, setLegendary] = useState(false);
  const [genOnly, setGenOnly] = useState(false);
  const [wanted, setWanted] = useState([]);
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState(null);
  const [picked, setPicked] = useState(null); // équipe en cours de choix, Pokémon par Pokémon
  const [choices, setChoices] = useState(null);
  const [excluded, setExcluded] = useState([]); // familles écartées avec « Pas lui »
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [swap, setSwap] = useState(null); // { i, list }
  const [guide, setGuide] = useState(false);
  const [hm, setHm] = useState("slave");
  const cache = useMemo(() => new Map(), [game.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const favorites = useMemo(topFavorites, []);

  if (data) setGameContext(data.tm, game.gen, data.tmBadges, data.bosses, game.id, data.harmless);
  const rate = p => { if (!cache.has(p.id)) cache.set(p.id, soloRating(p, game.gen)); return cache.get(p.id); };
  const hms = useMemo(() => (data ? requiredHMs(game, data) : []), [data, game]);
  // Micha : sans « Mes chouchous d'abord », « Mon top » ne compte pas du tout (ni bonus, ni « Un de tes chouchous »).
  // « Hop ! Selon mon top » : les favoris passent toujours avant ; sinon seulement si la case est cochée.
  const favs = useMemo(() => (favFirst || style === "hop" ? Object.assign(new Set(favorites), { first: true }) : new Set()), [favFirst, style, favorites]);
  const answers = { starterChains: starters, style, allowLegendary: legendary, genOnly, mustHave: wanted, favorites: favs, hm, hms };
  const maxWanted = 6 - Math.max(1, starters.filter(Boolean).length);
  const pool = useMemo(() => (data ? candidates(data, game, { starterChains: starters, allowLegendary: legendary, genOnly }) : []),
    [data, game, starters, legendary, genOnly]);

  const hmsFor = () => (hm === "team" ? hms : []);
  // Pokémon par Pokémon (Micha) : on part du starter et des Pokémon demandés.
  // « Fort dès le début » : le site compose toute l'équipe ; « Je choisis mon équipe » : place par place.
  useEffect(() => {
    if (step !== 5 || team || picked || !data) return undefined;
    if (style !== "pick") {
      setBusy(true);
      const t = setTimeout(() => { setTeam(finalizeTeam(fillTeam(data, game, answers, seedTeam(data, game, answers), cache), game.gen, hmsFor())); setBusy(false); }, 30);
      return () => clearTimeout(t);
    }
    setPicked(seedTeam(data, game, answers));
    return undefined;
  }, [step, team, picked, data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Choix pour la place suivante : calcul un peu long sur les grands Pokédex, on laisse d'abord s'afficher l'attente.
  useEffect(() => {
    if (step !== 5 || team || !picked || !data) return undefined;
    setBusy(true); setChoices(null);
    const t = setTimeout(() => {
      const list = picked.length < 6 ? nextChoices(data, game, answers, picked, cache, undefined, excluded) : [];
      if (!list.length) setTeam(finalizeTeam(picked, game.gen, hmsFor()));
      else setChoices(list);
      setBusy(false);
    }, 30);
    return () => clearTimeout(t);
  }, [step, team, picked, data, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  // « Pas lui » (Micha) : seule la carte écartée est remplacée, les autres restent à leur place.
  const dismiss = c => {
    const ex = [...excluded, c.pokemon.chain];
    setExcluded(ex);
    const shown = new Set(choices.map(x => x.pokemon.chain));
    const next = nextChoices(data, game, answers, picked, cache, RULES.wizard.choicesPerSlot + choices.length, ex)
      .find(x => !shown.has(x.pokemon.chain));
    setChoices(choices.map(x => (x === c ? next : x)).filter(Boolean));
  };
  const pick = p => setPicked([...picked, memberOf(p, game.gen, picked)]);
  const seedSize = data && picked ? seedTeam(data, game, answers).length : 0;
  const autoFill = () => {
    setBusy(true);
    setTimeout(() => { setTeam(finalizeTeam(fillTeam(data, game, answers, picked, cache, excluded), game.gen, hmsFor())); setBusy(false); }, 30);
  };

  const at = step === 5 ? 4 : step; // position dans la barre d'étapes (l'étape 5 « Équipe » est la 5e case)
  const go = n => { setStep(n); setSwap(null); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const restart = () => { setTeam(null); setPicked(null); setChoices(null); setExcluded([]); go(5); };
  const keep = () => saveTeam(game.id, team);
  const style_ = { "--v": game.color, "--v-ink": inkOn(game.color) };

  const q = query.trim().toLowerCase();
  const wantList = q ? pool.filter(p => p.name.toLowerCase().includes(q)).slice(0, 24) : [];

  return (
    <div className="builder wizard" style={style_}>
      <header className="game-bar">
        <button className="link-button" onClick={onLeave}>Changer de version</button>
        <div className="game-title">
          <span className="brand">PokéBuilder · mode guidé</span>
          <h1>{game.name}</h1>
        </div>
        <div className="game-actions">
          <button className="ghost-button" onClick={onExpert}>Mode expert</button>
        </div>
      </header>

      {changedRules.length > 0 && (
        <p className="notice">
          Tes règles perso sont actives ({changedRules.map(r => r.label.toLowerCase()).join(", ")}) : les notes en tiennent compte.{" "}
          <button className="link-button" onClick={() => { saveMyRules({}); location.reload(); }}>Revenir aux règles du site</button>
        </p>
      )}
      <ol className="wizard-steps" aria-label="Étapes">
        {STEPS.map((label, k) => (
          <li key={label} className={k === at ? "on" : k < at ? "done" : ""} aria-current={k === at ? "step" : undefined}>
            <span>{k + 1}</span>{label}
          </li>
        ))}
      </ol>

      {error && <p className="page-message">Les données de {game.name} n'ont pas pu être chargées : {error}.</p>}
      {loading && <p className="page-message">Chargement du Pokédex de {game.name}…</p>}

      {data && step === 1 && (
        <section className="wizard-panel">
          <h2>Quel starter as-tu choisi ?</h2>
          <p className="muted">En solo, tu n'en as qu'un{groups.length > 1 ? " par groupe" : ""}. La note dit comment sa forme finale s'en sort sur toute l'aventure.</p>
          {groups.map((group, gi) => (
            <div key={gi} className="choice-row">
              {group.map(chain => {
                const base = data.pokemon.find(p => p.species === chain) || data.byId.get(chain);
                const fin = finalOf(candidates(data, game, { starterChains: [chain], allowLegendary: true }), chain);
                if (!base) return null;
                const on = starters[gi] === chain;
                return (
                  <button key={chain} className={`choice-card${on ? " on" : ""}`} aria-pressed={on}
                    onClick={() => { const next = [...starters]; next[gi] = chain; setStarters(next); setTeam(null); setPicked(null); }}>
                    <img src={artwork(base.id)} alt="" width="120" height="120" />
                    <strong>{base.name}</strong>
                    <span className="slot-types">{base.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
                    {fin && <span className="choice-sub">devient {fin.name} <Grade rating={rate(fin)} /></span>}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="wizard-nav">
            <span />
            <button className="primary-button" disabled={starters.filter(Boolean).length < groups.length} onClick={() => go(2)}>Continuer</button>
          </div>
        </section>
      )}

      {data && step === 2 && (
        <section className="wizard-panel">
          <h2>Quelle équipe veux-tu ?</h2>
          <div className="choice-list">
            {Object.entries(STYLES).map(([k, s]) => (
              <button key={k} className={`choice-line${style === k ? " on" : ""}`} aria-pressed={style === k} onClick={() => { setStyle(k); setTeam(null); setPicked(null); }}>
                <strong>{s.label}</strong>
                <span>{s.text}</span>
              </button>
            ))}
          </div>
          {style === "hop" ? (
            <p className="muted small">{favorites.size ? `${favorites.size} favoris dans « Mon top » : ceux qui sont dans ce jeu passent en premier.` : "Tu n'as pas encore de favoris dans « Mon top » : le site composera la meilleure équipe."}</p>
          ) : (<>
          <label className="check big">
            <input type="checkbox" checked={favFirst} onChange={e => { setFavFirst(e.target.checked); setTeam(null); setPicked(null); }} />
            Mes chouchous d'abord
          </label>
          <p className="muted small">
            {favorites.size ? "Tes favoris de « Mon top » passent avant les autres, s'ils sont dans le jeu."
              : "Tu n'as pas encore de favoris dans « Mon top » : cette option ne change rien pour l'instant."}
          </p>
          </>)}
          <div className="wizard-nav">
            {groups.length ? <button className="link-button" onClick={() => go(1)}>Retour</button> : <span />}
            <button className="primary-button" disabled={!style} onClick={() => go(3)}>Continuer</button>
          </div>
        </section>
      )}

      {data && step === 3 && (
        <section className="wizard-panel">
          <h2>Tes envies</h2>
          <label className="check big">
            <input type="checkbox" checked={legendary} onChange={e => { setLegendary(e.target.checked); setTeam(null); setPicked(null); }} />
            Accepter les légendaires et fabuleux
          </label>
          <label className="check big">
            <input type="checkbox" checked={genOnly} onChange={e => { setGenOnly(e.target.checked); setTeam(null); setPicked(null); }} />
            Seulement des Pokémon de la {game.native === 1 ? "1re" : `${game.native}e`} génération (et les formes apparues dans ce jeu)
          </label>
          <h3>Les Pokémon que tu veux absolument (jusqu'à {maxWanted})</h3>
          <div className="wanted">
            {wanted.map(id => {
              const p = data.byId.get(id);
              return p && (
                <span key={id} className="wanted-chip">
                  <img src={sprite(p.id)} alt="" width="40" height="40" />{p.name}
                  <button onClick={() => { setWanted(wanted.filter(x => x !== id)); setTeam(null); setPicked(null); }} aria-label={`Retirer ${p.name}`}>×</button>
                </span>
              );
            })}
            {wanted.length < maxWanted && (
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Chercher un Pokémon (facultatif)" aria-label="Chercher un Pokémon" />
            )}
          </div>
          {wantList.length > 0 && wanted.length < maxWanted && (
            <ul className="want-results">
              {wantList.map(p => (
                <li key={p.id}>
                  <button onClick={() => { if (!wanted.some(id => data.byId.get(id)?.chain === p.chain)) setWanted([...wanted, p.id]); setQuery(""); setTeam(null); setPicked(null); }}>
                    <img src={sprite(p.id)} alt="" width="40" height="40" loading="lazy" />
                    <span>{p.name}</span>
                    <Grade rating={rate(p)} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q && !wantList.length && <p className="muted small">Aucun Pokémon de ce nom ne s'obtient en solo dans {game.name} (sous sa forme finale).</p>}
          {hms.length > 0 && (
            <>
              <h3>Les CS à prévoir ({hms.map(h => h.name).join(", ")})</h3>
              <div className="choice-list">
                {[
                  ["slave", "Un Pokémon à part pour les CS", "Un « esclave à CS » les apprend toutes : ton équipe garde ses meilleures attaques."],
                  ["team", "Répartir les CS dans l'équipe", "Chaque CS va au membre qui y perd le moins : pas besoin de Pokémon en plus."],
                ].map(([k, label, text]) => (
                  <button key={k} className={`choice-line${hm === k ? " on" : ""}`} aria-pressed={hm === k} onClick={() => { setHm(k); setTeam(null); setPicked(null); }}>
                    <strong>{label}</strong><span>{text}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="wizard-nav">
            <button className="link-button" onClick={() => go(2)}>Retour</button>
            <button className="primary-button" onClick={() => go(5)}>Composer mon équipe</button>
          </div>
        </section>
      )}

      {data && step === 5 && (
        <section className="wizard-panel">
          <h2>Ton équipe</h2>
          {!team && picked && (
            <>
              {picked.length > 0 && (
                <ul className="picked">
                  {picked.map(m => (
                    <li key={m.pokemon.id}>
                      <img src={sprite(m.pokemon.id)} alt="" width="48" height="48" />
                      <span><strong>{m.pokemon.name}</strong><Grade rating={rate(m.pokemon)} /></span>
                    </li>
                  ))}
                </ul>
              )}
              <h3>{picked.length === 0 ? "Choisis ton 1er Pokémon" : `Choisis ton ${picked.length + 1}e Pokémon`} <span className="muted small">({picked.length}/6)</span></h3>
              {busy && <p className="page-message">Je cherche les meilleurs choix…</p>}
              {choices && !busy && (
                <ul className="proposal">
                  {choices.map(c => {
                    const r = rate(c.pokemon);
                    return (
                      <li key={c.pokemon.id} className="proposal-card choice-card-pick">
                        <img src={artwork(c.pokemon.id)} alt="" width="96" height="96" onError={e => { e.currentTarget.src = sprite(c.pokemon.id); }} />
                        <div className="proposal-main">
                          <div className="proposal-title">
                            <strong>{c.pokemon.name}</strong>
                            <Grade rating={r} />
                          </div>
                          <span className="slot-types">{c.pokemon.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
                          <p>{reasonFor(c.member, [...picked, c.member], r, { starter: false, wanted: false, favorites: favs }, game.gen)}</p>
                          <span className="slot-moves">{c.member.moves.map(mv => <span key={mv.id} className="move-chip" data-type={mv.type}>{mv.name}</span>)}</span>
                        </div>
                        <div className="pick-actions">
                          <button className="primary-button" onClick={() => pick(c.pokemon)}>Prendre</button>
                          <button className="link-button" onClick={() => dismiss(c)}>Pas lui</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {excluded.length > 0 && (
                <p className="muted small">
                  {excluded.length === 1 ? "1 Pokémon écarté. " : `${excluded.length} Pokémon écartés. `}
                  <button className="link-button" onClick={() => { setExcluded([]); setRefresh(refresh + 1); }}>Les proposer à nouveau</button>
                </p>
              )}
              <div className="wizard-nav">
                {picked.length > seedSize
                  ? <button className="link-button" onClick={() => setPicked(picked.slice(0, -1))}>Retirer {picked[picked.length - 1].pokemon.name}</button>
                  : <button className="link-button" onClick={() => go(3)}>Retour</button>}
                <button className="ghost-button" disabled={busy} onClick={autoFill}>Compléter automatiquement</button>
              </div>
            </>
          )}
          {busy && !picked && !team && <p className="page-message">Je compose ton équipe…</p>}
          {team && (
            <>
              <ul className="proposal">
                {team.map((m, i) => {
                  const r = rate(m.pokemon);
                  const isStarter = starters.includes(m.pokemon.chain);
                  return (
                    <li key={m.pokemon.id} className="proposal-card">
                      <img src={artwork(m.pokemon.id)} alt="" width="96" height="96" onError={e => { e.currentTarget.src = sprite(m.pokemon.id); }} />
                      <div className="proposal-main">
                        <div className="proposal-title">
                          <strong>{m.pokemon.name}</strong>
                          <Grade rating={r} />
                        </div>
                        <span className="slot-types">{m.pokemon.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
                        <p>{reasonFor(m, team, r, { starter: isStarter, wanted: wanted.includes(m.pokemon.id), favorites: favs }, game.gen)}</p>
                        <span className="slot-moves">{m.moves.map(mv => <span key={mv.id} className="move-chip" data-type={mv.type}>{mv.name}{m.hms?.includes(mv.id) && <abbr className="hm-tag" title="CS obligatoire">CS</abbr>}</span>)}</span>
                      </div>
                      {!isStarter && (
                        <button className="ghost-button" onClick={() => setSwap(swap?.i === i ? null : { i, list: alternatives(data, game, answers, team, i, cache) })}>
                          {swap?.i === i ? "Garder" : "Changer"}
                        </button>
                      )}
                      {swap?.i === i && (
                        <div className="swap-list">
                          {swap.list.map(a => (
                            <button key={a.pokemon.id} className="swap-item" onClick={() => {
                              const next = [...team]; next[i] = memberOf(a.pokemon, game.gen, team.filter((_, k) => k !== i));
                              setTeam(finalizeTeam(next, game.gen, hm === "team" ? hms : [])); setSwap(null);
                            }}>
                              <img src={sprite(a.pokemon.id)} alt="" width="56" height="56" />
                              <span><strong>{a.pokemon.name}</strong> {whenText(rate(a.pokemon)) && <span className="muted small">{whenText(rate(a.pokemon))}</span>}</span>
                              <Grade rating={rate(a.pokemon)} />
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <h3>Ton parcours</h3>
              {data.bosses?.length ? (
                <>
                  <p className="muted small">Touche un combat pour voir ton équipe à ce moment-là : qui est déjà là, sous quelle forme, avec quelles attaques.</p>
                  <TeamTimeline team={team} bosses={data.bosses} gen={game.gen} />
                </>
              ) : <p className="muted">Les équipes des champions ne sont pas encore connues pour {game.name}.</p>}

              {hms.length > 0 && (
                <>
                  <h3>Les CS à prévoir</h3>
                  <HmSummary data={data} game={game} team={team} />
                </>
              )}

              <div className="wizard-final">
                <button className="primary-button" onClick={() => { keep(); setGuide(true); }}>Le guide de mon équipe</button>
                <button className="ghost-button" onClick={() => { keep(); onExpert(); }}>Ajuster en mode expert</button>
                <button className="link-button" onClick={() => go(2)}>Changer mes réponses</button>
                <button className="link-button" onClick={restart}>Recomposer</button>
              </div>
              <p className="muted small">« Le guide » et « Ajuster » gardent cette équipe sur cet appareil, à la place de l'équipe enregistrée pour {game.name}.</p>
            </>
          )}
        </section>
      )}

      {guide && team && <TeamGuide team={team} game={game} data={data} onClose={() => setGuide(false)} />}
    </div>
  );
}

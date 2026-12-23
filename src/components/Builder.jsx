import { useEffect, useMemo, useState } from "react";
import { useGameData } from "../lib/data";
import { EMPTY_TEAM, loadTeam, saveTeam, decodeShare, deserialize, encodeShare, defaultMoves, setGameContext, takenTMs, usesSingleTM, tmLabel } from "../lib/team";
import { starterConflicts } from "../lib/analysis";
import { inkOn } from "./ui";
import { usePrefs, challengeFilter } from "../lib/prefs";
import TeamSlot from "./TeamSlot";
import SlotEditor from "./SlotEditor";
import DexBrowser from "./DexBrowser";
import WeaknessView from "./WeaknessView";
import CoverageView from "./CoverageView";
import Suggestions from "./Suggestions";
import BossView from "./BossView";
import TeamGuide from "./TeamGuide";
import RulesPanel from "./RulesPanel";
import { changedRules } from "../lib/rules";

const TABS = [
  { key: "dex", label: "Pokédex" },
  { key: "weak", label: "Faiblesses" },
  { key: "cover", label: "Couverture" },
  { key: "suggest", label: "Suggestions" },
  { key: "bosses", label: "Grands combats" },
];

export default function Builder({ game, share, onLeave, onGuided }) {
  const { loading, data, error } = useGameData(game.id);
  const [team, setTeam] = useState(EMPTY_TEAM);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null); // fiche d'un Pokémon du Pokédex, sans l'ajouter
  const [tab, setTab] = useState("dex");
  const [copied, setCopied] = useState(false);
  const [guide, setGuide] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const prefs = usePrefs();
  const pool = useMemo(() => data ? data.pokemon.filter(challengeFilter(game, prefs.challenge)) : [], [data, game, prefs.challenge]);

  // Équipe partagée par lien, sinon équipe sauvegardée sur cet appareil.
  useEffect(() => {
    if (!data) return;
    setTeam(share ? deserialize(decodeShare(share), data) : loadTeam(game.id, data));
    setReady(true);
    if (share) history.replaceState(null, "", `#/${game.id}/expert`);
  }, [data, game.id, share]);

  useEffect(() => { if (ready) saveTeam(game.id, team); }, [ready, game.id, team]);

  if (data) setGameContext(data.tm, game.gen, data.tmBadges, data.bosses, game.id, data.harmless);
  const filled = team.filter(Boolean).length;
  // CT à usage unique données à plusieurs Pokémon (jusqu'à la 4e génération).
  const tmClashes = (() => {
    if (!data || game.gen > 4) return [];
    const users = new Map();
    for (const m of team) if (m) for (const mv of m.moves) if (usesSingleTM(mv, m.pokemon)) {
      if (!users.has(mv.id)) users.set(mv.id, { move: mv, names: [] });
      users.get(mv.id).names.push(m.pokemon.name);
    }
    return [...users.values()].filter(u => u.names.length > 1);
  })();
  const inTeam = useMemo(() => new Set(team.filter(Boolean).map(m => m.pokemon.id)), [team]);
  const conflicts = data ? starterConflicts(team, game.starters) : [];

  function addPokemon(pokemon) {
    const slot = team.findIndex(m => !m);
    if (slot === -1) return false;
    const next = [...team];
    next[slot] = { pokemon, ability: (pokemon.abilities.find(a => !a.hidden) ?? pokemon.abilities[0])?.id ?? null, moves: defaultMoves(pokemon, game.gen, takenTMs(team)) };
    setTeam(next);
    return true;
  }
  function addMember(member) {
    const slot = team.findIndex(m => !m);
    if (slot === -1) return;
    const next = [...team];
    next[slot] = member;
    setTeam(next);
  }
  const openPreview = pokemon => setPreview({ pokemon, ability: (pokemon.abilities.find(a => !a.hidden) ?? pokemon.abilities[0])?.id ?? null, moves: defaultMoves(pokemon, game.gen, takenTMs(team)) });
  function updateSlot(i, member) {
    const next = [...team];
    next[i] = member;
    setTeam(next);
  }
  function shareLink() {
    const url = `${location.origin}${location.pathname}#/${game.id}/${encodeShare(team)}`;
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  const style = { "--v": game.color, "--v-ink": inkOn(game.color) };

  return (
    <div className="builder" style={style}>
      <header className="game-bar">
        <button className="link-button" onClick={onLeave}>Changer de version</button>
        <div className="game-title">
          <span className="brand">PokéBuilder · mode expert</span>
          <h1>{game.name}</h1>
        </div>
        <div className="game-actions">
          <button className="ghost-button" onClick={onGuided}>Mode guidé</button>
          <button className="ghost-button" onClick={() => setRulesOpen(true)}>Mes règles{changedRules.length ? ` (${changedRules.length})` : ""}</button>
          <button className="ghost-button" onClick={shareLink} disabled={!filled}>
            {copied ? "Lien copié" : "Copier le lien de l'équipe"}
          </button>
        </div>
      </header>

      {changedRules.length > 0 && (
        <p className="notice">
          Tes règles perso sont actives ({changedRules.length} réglage{changedRules.length > 1 ? "s" : ""} changé{changedRules.length > 1 ? "s" : ""}) : les notes et les builds en tiennent compte.{" "}
          <button className="link-button" onClick={() => setRulesOpen(true)}>Modifier</button>
        </p>
      )}
      {rulesOpen && <RulesPanel onClose={() => setRulesOpen(false)} />}

      {game.approx && (
        <p className="notice">
          Pour ce jeu, les lieux de capture ne sont pas connus : la disponibilité est estimée à partir du Pokédex
          {game.counterpart ? " et de la liste des exclusifs" : ""}. Certains Pokémon peuvent demander une vérification.
        </p>
      )}

      {error && <p className="page-message">Les données de {game.name} n'ont pas pu être chargées : {error}.</p>}
      {loading && <p className="page-message">Chargement du Pokédex de {game.name}…</p>}

      {data && (
        <>
          <section className="team" aria-label="Équipe">
            <div className="team-head">
              <h2>Équipe <span className="count">{filled}/6</span></h2>
              {filled > 0 && (
                <span className="team-head-actions">
                  <button className="ghost-button" onClick={() => setGuide(true)}>Guide de mon équipe</button>
                  <button className="link-button" onClick={() => setTeam(EMPTY_TEAM)}>Vider l'équipe</button>
                </span>
              )}
            </div>
            {conflicts.length > 0 && (
              <p className="warning">
                Tu ne peux choisir qu'un seul Pokémon de départ en solo :{" "}
                {conflicts.map(c => c.map(id => data.pokemon.find(p => p.species === id)?.name).join(" et ")).join(" ; ")}.
              </p>
            )}
            {tmClashes.length > 0 && (
              <p className="notice warn">
                {tmClashes.map(c => `${tmLabel(c.move.id)} ${c.move.name} est donnée à ${c.names.join(" et ")}`).join(" ; ")} :
                dans ce jeu, chaque CT ne s'utilise qu'une fois. Garde-la pour un seul Pokémon (« Proposer un build » en tient compte).
              </p>
            )}
            <div className="team-grid">
              {team.map((m, i) => (
                <TeamSlot
                  key={i}
                  member={m}
                  gen={game.gen}
                  onOpen={() => (m ? setEditing(i) : setTab("dex"))}
                  onRemove={() => updateSlot(i, null)}
                />
              ))}
            </div>
          </section>

          <nav className="tabs" role="tablist">
            {TABS.map(t => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} className="tab" onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </nav>

          <section className="panel">
            {tab === "dex" && <DexBrowser game={game} pokemon={data.pokemon} inTeam={inTeam} teamFull={filled === 6} onAdd={addPokemon} onOpen={openPreview} />}
            {tab === "weak" && <WeaknessView team={team} gen={game.gen} />}
            {tab === "cover" && <CoverageView team={team} gen={game.gen} onChange={updateSlot} />}
            {tab === "bosses" && <BossView bosses={data.bosses} team={team} gen={game.gen} gameName={game.name} />}
            {tab === "suggest" && <Suggestions team={team} pool={pool} accuracy={prefs.accuracy} gen={game.gen} teamFull={filled === 6} onAdd={addPokemon} />}
          </section>

          {editing !== null && team[editing] && (
            <SlotEditor
              member={team[editing]}
              game={game}
              bosses={data.bosses}
              taken={takenTMs(team, editing)}
              onChange={m => updateSlot(editing, m)}
              onRemove={() => { updateSlot(editing, null); setEditing(null); }}
              onClose={() => setEditing(null)}
            />
          )}
          {preview && (
            <SlotEditor
              member={preview}
              game={game}
              bosses={data.bosses}
              taken={takenTMs(team)}
              onChange={setPreview}
              onAdd={inTeam.has(preview.pokemon.id) || filled === 6 ? null : () => { addMember(preview); setPreview(null); }}
              addLabel={inTeam.has(preview.pokemon.id) ? "Déjà dans l'équipe" : filled === 6 ? "Équipe complète" : null}
              onClose={() => setPreview(null)}
            />
          )}
          {guide && <TeamGuide team={team} game={game} data={data} onClose={() => setGuide(false)} />}
        </>
      )}
    </div>
  );
}

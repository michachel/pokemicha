import { artwork } from "../lib/data";
import { TypeBadge, StatusBadge, Grade } from "./ui";
import { soloRating } from "../lib/rating";

export default function TeamSlot({ member, gen, onOpen, onRemove }) {
  if (!member) {
    return (
      <button className="slot slot-empty" onClick={onOpen}>
        <span className="slot-plus" aria-hidden="true">+</span>
        <span>Ajouter depuis le Pokédex</span>
      </button>
    );
  }
  const { pokemon, ability, moves } = member;
  const abilityName = pokemon.abilities.find(a => a.id === ability)?.name;
  return (
    <div className="slot-wrap">
    <button className="slot" onClick={onOpen} aria-label={`Modifier ${pokemon.name}`}>
      <img className="slot-sprite" src={artwork(pokemon.id)} alt="" width="96" height="96" />
      <span className="slot-name">{pokemon.name}</span>
      <StatusBadge status={pokemon.status} why={pokemon.why} />
      <span className="slot-types">{pokemon.types.map(t => <TypeBadge key={t} type={t} small />)}</span>
      {abilityName && <span className="slot-ability">{abilityName}</span>}
      <span className="slot-moves">
        {moves.length ? moves.map(m => <span key={m.id} className="move-chip" data-type={m.type}>{m.name}</span>)
          : <span className="muted">Aucune attaque choisie</span>}
      </span>
    </button>
    <span className="slot-grade"><Grade rating={soloRating(pokemon, gen)} /></span>
    <button className="slot-remove" onClick={onRemove} aria-label={`Retirer ${pokemon.name} de l'équipe`} title="Retirer de l'équipe">×</button>
    </div>
  );
}

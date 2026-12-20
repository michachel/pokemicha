import { artwork } from "../lib/data";
import { inkOn } from "./ui";

export default function GamePicker({ games, onPick }) {
  const series = [...new Set(games.map(g => g.series))];
  return (
    <div className="picker">
      <header className="picker-hero">
        <p className="brand">PokéBuilder</p>
        <h1>Ton équipe pour une partie en solo</h1>
        <p className="lede">
          Choisis ta version : seuls les Pokémon que tu peux vraiment obtenir seul te seront proposés,
          sans exclusifs de l'autre version ni évolutions par échange.
        </p>
        <a className="mytop-link" href="#/mon-top">
          <strong>Mon top</strong>
          <span>Ton Pokémon préféré de chaque type, ton légendaire et ton favori, génération par génération</span>
        </a>
      </header>

      <div className="picker-gens">
        {series.map(s => (
          <section key={s} className="gen-row">
            <h2>{s}</h2>
            <div className="gen-games">
              {games.filter(g => g.series === s).map(g => (
                <button
                  key={g.id}
                  className="cartridge"
                  style={{ "--v": g.color, "--v-ink": inkOn(g.color) }}
                  onClick={() => onPick(g.id)}
                >
                  <img src={artwork(g.art)} alt="" loading="lazy" width="96" height="96" />
                  <span className="cartridge-name">{g.name}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <footer className="picker-note">
        Données issues de PokéAPI. Pour Diamant Étincelant / Perle Scintillante, Légendes Arceus, Écarlate / Violet et Légendes Z-A,
        les lieux de capture ne sont pas encore connus : la disponibilité est estimée à partir du Pokédex du jeu.
      </footer>
    </div>
  );
}

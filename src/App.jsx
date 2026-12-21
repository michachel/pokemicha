import { useEffect, useState } from "react";
import { useGames } from "./lib/data";
import GamePicker from "./components/GamePicker";
import Builder from "./components/Builder";
import Wizard from "./components/Wizard";
import MyTop from "./components/MyTop";
import Footer from "./components/Footer";

// Adresse : #/<jeu> (mode guidé), #/<jeu>/expert ou #/<jeu>/<équipe partagée> (mode expert)
function readHash() {
  const [, gameId = "", share = ""] = window.location.hash.split("/");
  return { gameId, share };
}

export default function App() {
  const { games, error } = useGames();
  const [route, setRoute] = useState(readHash);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const game = games?.find(g => g.id === route.gameId);

  useEffect(() => {
    document.title = game ? `${game.name} · PokéBuilder` : "PokéBuilder";
  }, [game]);

  let page;
  if (error) page = <p className="page-message">Les données du site n'ont pas pu être chargées : {error}. Recharge la page.</p>;
  else if (!games) page = <p className="page-message">Chargement…</p>;
  else if (route.gameId === "mon-top") page = <MyTop onLeave={() => { window.location.hash = ""; }} />;
  else if (!game) page = <GamePicker games={games} onPick={id => { window.location.hash = `/${id}`; }} />;
  else if (!route.share) page = (
    <Wizard
      key={game.id}
      game={game}
      onLeave={() => { window.location.hash = ""; }}
      onExpert={() => { window.location.hash = `/${game.id}/expert`; }}
    />
  );
  else page = (
    <Builder
      key={game.id}
      game={game}
      games={games}
      share={route.share === "expert" ? "" : route.share}
      onLeave={() => { window.location.hash = ""; }}
      onGuided={() => { window.location.hash = `/${game.id}`; }}
    />
  );
  return <>{page}<Footer /></>;
}

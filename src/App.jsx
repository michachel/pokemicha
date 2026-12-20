import { useEffect, useState } from "react";
import { useGames } from "./lib/data";
import GamePicker from "./components/GamePicker";
import Builder from "./components/Builder";
import MyTop from "./components/MyTop";
import Footer from "./components/Footer";

// Adresse : #/<jeu> ou #/<jeu>/<équipe partagée>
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
  else page = (
    <Builder
      key={game.id}
      game={game}
      games={games}
      share={route.share}
      onLeave={() => { window.location.hash = ""; }}
    />
  );
  return <>{page}<Footer /></>;
}

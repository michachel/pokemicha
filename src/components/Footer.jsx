import { useEffect, useState } from "react";

// Bouton « Installer » : Chrome et Android proposent l'installation, iPhone et iPad passent par le menu Partager.
function useInstall() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone);
  useEffect(() => {
    const onPrompt = e => { e.preventDefault(); setPrompt(e); };
    const onDone = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onDone);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onDone); };
  }, []);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return { prompt, installed, ios, install: async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null); } };
}

export default function Footer() {
  const { prompt, installed, ios, install } = useInstall();
  const [iosHelp, setIosHelp] = useState(false);
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-col">
          <strong className="footer-brand">PokéBuilder</strong>
          <p>Compose une équipe jouable en solo, sans échange, pour chaque version, et fais le top de tes Pokémon préférés.</p>
          {!installed && (prompt || ios) && (
            <div className="footer-install">
              <button className="install-button" onClick={prompt ? install : () => setIosHelp(v => !v)}>Installer l'application</button>
              {iosHelp && <p className="small">Sur iPhone ou iPad : touche le bouton Partager de Safari, puis « Sur l'écran d'accueil ».</p>}
            </div>
          )}
          {installed && <p className="small">Application installée : elle marche aussi sans connexion pour les pages déjà ouvertes.</p>}
        </div>
        <nav className="footer-col" aria-label="Pages">
          <strong>Aller à</strong>
          <a href="#/">Choisir une version</a>
          <a href="#/mon-top">Mon top</a>
          <a href="https://github.com/michachel/pokemicha" target="_blank" rel="noreferrer">Code source</a>
        </nav>
        <div className="footer-col">
          <strong>Sources</strong>
          <p>Pokémon, attaques, lieux de capture : <a href="https://pokeapi.co" target="_blank" rel="noreferrer">PokeAPI</a>. Équipes des champions : projets de rétro-ingénierie <a href="https://github.com/pret" target="_blank" rel="noreferrer">pret</a>. Images : <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noreferrer">PokeAPI/sprites</a>.</p>
          <p className="small">Tes équipes et ton top restent sur cet appareil : rien n'est envoyé ailleurs.</p>
        </div>
      </div>
      <p className="footer-legal">Site de fan non officiel, gratuit et sans publicité. Pokémon et les noms des Pokémon sont des marques de Nintendo, Creatures et Game Freak. © The Pokémon Company.</p>
    </footer>
  );
}

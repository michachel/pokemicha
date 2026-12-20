import { useEffect, useRef, useState } from "react";
import { artwork, sprite } from "../lib/data";
import PixelBackground from "./PixelBackground";

// Révélation de l'image exportée : le podium monte marche par marche (3e, 2e, 1er) sous une pluie de confettis,
// puis l'image apparaît avec le bouton de téléchargement. Sans animation si le système le demande.
const CONFETTI = ["#e3350d", "#f7c948", "#2980ef", "#3fa129", "#ef70ef", "#ffffff"];

export default function ExportReveal({ url, podium, scene, onClose }) {
  const dialog = useRef(null);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [stage, setStage] = useState(reduced ? "image" : "podium");
  useEffect(() => { const el = dialog.current; if (el && !el.open) el.showModal(); }, []);
  useEffect(() => {
    if (stage !== "podium") return undefined;
    const t = setTimeout(() => setStage("image"), 2600);
    return () => clearTimeout(t);
  }, [stage]);

  const download = () => {
    const a = document.createElement("a");
    a.href = url; a.download = "mon-top-pokemon.png";
    document.body.appendChild(a); a.click(); a.remove();
  };
  // Sur téléphone : partager directement l'image (messages, galerie…) quand le système le permet.
  const [file, setFile] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(url).then(r => r.blob()).then(b => {
      const f = new File([b], "mon-top-pokemon.png", { type: "image/png" });
      if (live && navigator.canShare?.({ files: [f] })) setFile(f);
    }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  const share = () => navigator.share({ files: [file], title: "Mon top Pokémon" }).catch(() => {});
  const order = [1, 0, 2];
  return (
    <dialog ref={dialog} className="reveal" onClose={onClose} aria-label="Ton image Mon top">
      {/* Le décor animé de la région du champion, derrière tout le reste. */}
      <div className="reveal-scene" aria-hidden="true"><PixelBackground kind={scene} type={podium[0]?.types[0]} /></div>
      <div className="reveal-rays" aria-hidden="true" />
      {stage === "podium" && (
        <div className="reveal-podium" onClick={() => setStage("image")}>
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 60 }, (_, i) => (
              <span key={i} style={{
                left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length],
                animationDelay: `${1.2 + (i % 12) * 0.08}s`, animationDuration: `${1.6 + (i % 5) * 0.3}s`,
                transform: `rotate(${i * 29}deg)`,
              }} />
            ))}
          </div>
          <div className="reveal-steps">
            {order.map(i => (
              <div key={i} className={`reveal-step rs-${i + 1}`}>
                {podium[i] && <img src={artwork(podium[i].id)} alt="" onError={e => { e.currentTarget.src = sprite(podium[i].id); }} />}
                <span className="reveal-name">{podium[i]?.name ?? ""}</span>
                <span className="reveal-place">{["1er", "2e", "3e"][i]}</span>
              </div>
            ))}
          </div>
          <p className="reveal-skip">Touche l'écran pour passer</p>
        </div>
      )}
      {stage === "image" && (
        <div className="reveal-image">
          <img src={url} alt="Mon top Pokémon" />
          <p className="reveal-rotate">Tourne ton téléphone pour voir l'image en grand.</p>
          <div className="reveal-actions">
            <button className="reveal-download" onClick={download}>Télécharger l'image</button>
            {file && <button className="reveal-download secondary" onClick={share}>Partager</button>}
            <button className="link-button" onClick={onClose}>Fermer</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

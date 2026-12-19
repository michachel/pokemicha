import { usePrefs, setPref, ACCURACY_MODES } from "../lib/prefs";
import { TYPE_COLORS, TYPE_FR } from "../lib/types";
import { STATUS } from "../lib/data";

// Couleur de texte lisible sur un fond donné.
export function inkOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(c => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.4 ? "#141821" : "#ffffff";
}

export function TypeBadge({ type, small }) {
  const c = TYPE_COLORS[type] || "#888";
  return (
    <span className={`type-badge${small ? " small" : ""}`} style={{ background: c, color: inkOn(c) }}>
      {TYPE_FR[type] ?? type}
    </span>
  );
}

export function StatusBadge({ status, why }) {
  if (status === "ok") return null;
  const label = status === "exclusive" && why ? `Exclusif ${why}` : STATUS[status].short;
  return <span className={`status-badge st-${status}`} title={why || STATUS[status].label}>{label}</span>;
}

export function Mult({ value }) {
  const label = value === 0 ? "0" : value === 0.25 ? "¼" : value === 0.5 ? "½" : value === 1 ? "" :
    Number.isInteger(value) ? `${value}` : value.toFixed(2).replace(/0$/, "");
  const cls = value === 0 ? "m-immune" : value < 1 ? "m-resist" : value > 1 ? (value >= 4 ? "m-quad" : "m-weak") : "m-neutral";
  return <span className={`mult ${cls}`}>{label ? `×${label}` : "·"}</span>;
}

export function Grade({ rating, large }) {
  if (!rating) return null;
  return (
    <span className={`grade grade-${rating.grade}${large ? " large" : ""}`} title={rating.reasons.map(r => r[1]).join("\n")}>
      {rating.grade}
    </span>
  );
}

// Choix du poids de la précision (partagé entre la fiche et la couverture).
export function AccuracyChoice() {
  const prefs = usePrefs();
  return (
    <select className="accuracy-choice" value={prefs.accuracy} onChange={e => setPref("accuracy", e.target.value)}
      aria-label="Poids de la précision" title="Pour choisir les attaques : une attaque qui rate fait perdre un tour">
      {ACCURACY_MODES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}

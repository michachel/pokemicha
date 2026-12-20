// Réglages de l'utilisateur, gardés dans le navigateur.
import { useSyncExternalStore } from "react";

const KEY = "pokebuilder:reglages";
const DEFAULTS = { accuracy: "strong", challenge: { versionOnly: false, genOnly: false } };
let prefs = DEFAULTS;
try { prefs = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* stockage indisponible */ }
const listeners = new Set();

export function setPref(key, value) {
  prefs = { ...prefs, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* stockage indisponible */ }
  listeners.forEach(l => l());
}
export function getPrefs() { return prefs; }
export function usePrefs() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => prefs);
}

// Poids de la précision pour choisir une attaque.
// strong : une attaque qui rate fait perdre un tour, on la pénalise deux fois (Cascade 80/100 > Hydroqueue 90/90).
export const ACCURACY_MODES = [
  ["strong", "La précision compte beaucoup"],
  ["normal", "La précision compte un peu"],
  ["none", "Seule la puissance compte"],
];
export function accuracyFactor(move) {
  const acc = (move.accuracy ?? 100) / 100;
  return prefs.accuracy === "none" ? 1 : prefs.accuracy === "normal" ? acc : acc * acc;
}

// Défi : seulement les Pokémon exclusifs à la version, ou seulement ceux de la génération du jeu.
export function challengeFilter(game, challenge = prefs.challenge) {
  return p => (!challenge.versionOnly || !game.counterpart || p.versionExclusive) &&
    (!challenge.genOnly || isNew(game, p));
}
// Nouveauté du jeu : Pokémon de sa génération, ou forme apparue dans ce jeu (Méga, forme régionale…).
export function isNew(game, p) {
  return p.gen === game.native || p.newForm;
}

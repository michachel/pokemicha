// Dès quand on a chaque CT/CS : nombre de badges qu'il faut pour l'obtenir (et pour s'en servir, pour une CS).
// 9 = après la Ligue. Relevé dans le code des jeux reconstitué par pret (objets au sol, cadeaux, boutiques).
// Les lieux suivent les tables de progress.mjs (Céladopole = 3 badges, Safrania = 4, Cramois'Île = 5…).

// Rouge / Bleu / Jaune. Boutique de Céladopole (3) : CT01, 02, 05, 07, 09, 17, 32, 33, 37.
const GEN1 = {
  CT01: 1, CT02: 3, CT03: 4, CT04: 1, CT05: 3, CT06: 5, CT07: 3, CT08: 2, CT09: 3, CT10: 3,
  CT11: 2, CT12: 1, CT13: 3, CT14: 5, CT15: 3, CT16: 4, CT17: 3, CT18: 3, CT19: 1, CT20: 4,
  CT21: 4, CT22: 5, CT23: 3, CT24: 3, CT25: 5, CT26: 4, CT27: 8, CT28: 1, CT29: 4, CT30: 2,
  CT31: 4, CT32: 3, CT33: 3, CT34: 1, CT35: 5, CT36: 4, CT37: 3, CT38: 7, CT39: 4, CT40: 4,
  CT41: 3, CT42: 2, CT43: 8, CT44: 2, CT45: 1, CT46: 6, CT47: 8, CT48: 3, CT49: 3, CT50: 3,
  CS01: 2, CS02: 4, CS03: 5, CS04: 4, CS05: 1,
};

// Rouge Feu / Vert Feuille. Séisme (CT26) : cadeau de Giovanni, donc à la toute fin.
const FRLG = {
  CT01: 4, CT02: 8, CT03: 2, CT04: 6, CT05: 1, CT06: 5, CT07: 8, CT08: 4, CT09: 1, CT10: 9,
  CT11: 4, CT12: 3, CT13: 3, CT14: 5, CT15: 3, CT16: 3, CT17: 5, CT18: 4, CT19: 4, CT20: 3,
  CT21: 3, CT22: 5, CT23: 3, CT24: 3, CT25: 5, CT26: 8, CT27: 4, CT28: 1, CT29: 4, CT30: 3,
  CT31: 2, CT32: 4, CT33: 3, CT34: 3, CT35: 3, CT36: 9, CT37: 8, CT38: 7, CT39: 1, CT40: 2,
  CT41: 4, CT42: 9, CT43: 1, CT44: 2, CT45: 1, CT46: 1, CT47: 4, CT48: 4, CT49: 3, CT50: 8,
  CS01: 2, CS02: 4, CS03: 5, CS04: 4, CS05: 1, CS06: 7, CS07: 9,
};

// Or / Argent / Cristal. Kanto (Céladopole, Safrania…) : après la Ligue.
const GEN2 = {
  CT01: 5, CT02: 2, CT03: 9, CT04: 3, CT05: 1, CT06: 9, CT07: 9, CT08: 3, CT09: 9, CT10: 4,
  CT11: 7, CT12: 2, CT13: 4, CT14: 2, CT15: 9, CT16: 7, CT17: 9, CT18: 5, CT19: 9, CT20: 3,
  CT21: 2, CT22: 4, CT23: 5, CT24: 8, CT25: 2, CT26: 8, CT27: 2, CT28: 2, CT29: 9, CT30: 4,
  CT31: 1, CT32: 9, CT33: 2, CT34: 4, CT35: 7, CT36: 6, CT37: 4, CT38: 2, CT39: 1, CT40: 5,
  CT41: 2, CT42: 9, CT43: 4, CT44: 7, CT45: 3, CT46: 6, CT47: 9, CT48: 2, CT49: 2, CT50: 2,
  CS01: 2, CS02: 5, CS03: 4, CS04: 4, CS05: 1, CS06: 7, CS07: 8,
};

export const TM_BADGES = {
  red: GEN1, blue: GEN1, yellow: GEN1, firered: FRLG, leafgreen: FRLG,
  gold: GEN2, silver: GEN2, crystal: GEN2,
};

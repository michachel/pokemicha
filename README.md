# PokéBuilder

Compose ton équipe Pokémon pour une partie **en solo** : tu choisis ta version, et le site ne te propose que
les Pokémon que tu peux vraiment obtenir seul (pas d'exclusifs de l'autre version, pas d'évolutions par échange).

Site : https://michachel.github.io/pokemicha

## Ce que fait le site

- 38 versions, de Rouge/Bleu à Légendes Z-A, chacune avec son propre Pokédex.
- Pour chaque Pokémon : où le trouver, comment il évolue, ou s'il s'obtient par un œuf.
- Statut de chaque Pokémon : obtenable en solo, exclusif à l'autre version, évolution par échange, absent.
- Équipe de 6 avec talent et 4 attaques (attaques apprises dans ce jeu, avec leurs valeurs de l'époque).
- Faiblesses de l'équipe et couverture offensive, avec la table des types de la bonne génération.
- Suggestions de Pokémon obtenables pour combler les faiblesses.
- Avertissement si l'équipe contient deux Pokémon de départ (un seul au choix).
- Équipe sauvegardée dans le navigateur, et lien de partage.

## Développement

```bash
npm install
npm run dev       # site en local
npm run data      # régénère public/data à partir des CSV de PokéAPI
npm run deploy    # construit et publie sur GitHub Pages
```

Les données (`public/data`) sont générées par `scripts/build-data.mjs` à partir des CSV de
[PokéAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv). Les réglages de chaque jeu
(couleurs, Pokémon de départ, exclusifs des jeux sans données de capture) sont dans `scripts/games.config.mjs`.

Limite connue : PokéAPI n'a pas de lieux de capture pour Diamant Étincelant / Perle Scintillante
(on reprend ceux de Diamant / Perle), Légendes Arceus, Écarlate / Violet et Légendes Z-A. Pour ces jeux, la
disponibilité est estimée à partir du Pokédex et d'une liste d'exclusifs.

## Règles

Toutes les règles du site (solo, attaques à éviter, casino, CT/CS, notes, combats contre les champions…) sont
dans [`src/rules.json`](src/rules.json) : la liste `regles` les décrit, et les listes qui suivent sont lues
directement par le site et par `scripts/build-data.mjs`. Pour changer une règle, on change ce fichier.

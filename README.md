# Cynthia Rakotoarison — Portfolio 3D

Un appartement interactif qui se construit au chargement, puis se découvre au défilement. Une visite guidée relie six objets à la présentation, au parcours, aux projets, aux compétences, au CV et aux contacts de Cynthia.

**Site :** https://cynthia-rakotoarison.vercel.app/

## Développement

```sh
npm ci
npm run dev
```

La scène autonome se trouve dans `public/atelier/` et s’ouvre localement à `/atelier/`. Elle utilise Three.js fourni dans le dépôt et un affichage compatible lorsque WebGL est indisponible.

```sh
npm run build
```

Vite copie la scène et ses médias dans `dist/atelier/`. Le plugin `atelier-production-entry` conserve l’entrée React dans `dist/classic.html`, puis place l’index de la scène à la racine du site. La version React précédente reste accessible à `/home`, `/about`, `/projects` et `/tools`.

## Modifier le portfolio

- `public/atelier/assets/portfolio/content.json` : projets, biographie, parcours, compétences et liens.
- `public/atelier/PortfolioUI.js` : rubriques, galerie et visite guidée.
- `public/atelier/RoomTour.js` : déplacements de caméra et parallaxe.
- `public/atelier/app.js` : scène, modèles et cartes 3D.
- `public/atelier/portfolio.css` : interface et adaptations mobile.

Voir [la documentation de l’atelier](docs/atelier-3d.md) pour les interactions, les sources et les limites de vérification. Les licences des modèles sont conservées dans `public/atelier/credits.html` et les fichiers de crédits associés.

## L’atelier des idées

La version 3D propose un appartement coloré, une visite à hauteur des yeux et une galerie de projets déployée devant le bureau. Le défilement parcourt les cartes ; les fiches restent accessibles au clavier, et les animations respectent la préférence de réduction des mouvements. L’accueil 3D est également servi en développement avec `npm run dev`.

Contrôle du mode compatible : `node scripts/check-near-plane.mjs`.

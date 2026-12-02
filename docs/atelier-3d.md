# Cynthia — Atelier interactif

Un portfolio dans un appartement 3D qui se construit au chargement. L’expérience associe la scène existante et le contenu réel de Cynthia Rakotoarison.

## Parcours

- Entrer dans l’atelier lance une visite en six étapes. Le défilement, le glissement vertical, les boutons précédent/suivant et les repères de progression déplacent la caméra vers chaque objet.
- Télévision : présentation ; cadres : parcours ; ordinateur : projets ; livres : compétences ; document sur le bureau : CV ; téléphone : réseaux sociaux.
- Les repères montrent l’objet actif. Le menu Explorer permet de rejoindre directement chaque rubrique. Le visiteur peut quitter la visite pour explorer librement et revenir à la vue d’ensemble.
- L’ordinateur ouvre un ruban de 11 cartes 3D avec les vrais aperçus des projets. Le survol soulève les cartes ; le clic ouvre une fiche avec sa description, ses outils et son lien réel. Les filtres Tous, UX/UI et Développement ainsi qu’une liste accessible complètent la galerie.
- Échap ferme une fiche, puis revient à l’atelier. Les flèches permettent d’avancer dans la scène et la galerie. Les dialogues conservent le focus clavier ; les boutons HTML offrent une alternative au clic 3D.
- Le lit et la commande jour/nuit changent l’ambiance. Les préférences système de réduction des animations sont respectées.

## Contenu réel

`dist/assets/portfolio/content.json` centralise les 11 projets, 7 étapes du parcours, 21 compétences, photos, liens sociaux et CV. Les médias sont locaux. Les données proviennent du portfolio public https://cynthia-rakotoarison.vercel.app/ et le CV original de `CyahRa/portfolio_Cynthia/dist/cv.pdf`.

Le manifeste `docs/portfolio-source-manifest.json` documente la provenance et les différences entre les dates du site et du PDF. Les sources sont conservées sans inventer de réconciliation. Aucun prix n’est attribué à la participation Frontend Award 2023.

`PortfolioUI.js` gère les rubriques et le guidage ; `RoomTour.js` les cadrages et le parallaxe ; `PortfolioContent.js` les textures des vrais projets ; `app.js` la scène et les interactions.

## Assets
Les modèles viennent des fichiers fournis : appartement White-room1, lit avec chevets extrait de Mini Project: Bedroom, canapé Chou, table basse Flippa en chêne avec rangement, télévision Tele, bureau, chaise et portable. Le canapé fait face à la télévision fixée au mur, la table est placée entre les deux. Le coin nuit et le bureau sont au fond de l’appartement. La porte coulissante et son rail sont extraits dans `door.glb`, placés à gauche de la télévision ; l’ancienne ouverture est refermée. Le lit est posé au sol à partir des sommets réels de sa géométrie : les boîtes englobantes des éléments inclinés surestimaient son volume et le faisaient flotter. Une ombre de contact complète son ancrage.

Le plafond et les deux façades côté caméra sont ouverts pour la vue en coupe. Les sols de présentation du mobilier, la suspension et les pieds du téléviseur ont été retirés. Les textures sont réduites à 1024 pixels ; le lit et le canapé sont simplifiés. Les cinq nouveaux modèles totalisent environ 2,4 Mo. Les scripts `scripts/prepare-apartment.py` et `scripts/optimize-apartment.mjs` documentent ces transformations. Les crédits individuels et les licences CC BY / CC BY-NC sont dans `dist/credits.html` et `dist/assets/apartment-credits.json`.

## Exécution
La plante procédurale est remplacée par `plante.glb`, fourni par l’utilisateur (Plante, F.Emna, CC BY 4.0). Le modèle est posé au sol à gauche du bureau. Textures limitées à 1024 pixels et géométrie simplifiée : environ 1,85 Mo livrés au lieu de 36,5 Mo. Préparation : `python scripts/prepare-plant.py <dossier-contenant-plante.glb>`, puis `node scripts/optimize-plant.mjs`. Métadonnées d’origine dans `dist/assets/plant-credits.json`.

Servir `dist/` avec un serveur HTTP statique. Aucun CDN ni build n’est nécessaire. `package.json` et le lockfile servent à retrouver la version de Three.js ; la distribution contient ses modules et sa licence.

WebGL est utilisé lorsqu’il est disponible. Le mode compatible Canvas 2D utilise les mêmes modèles, le même placement et les mêmes interactions, avec une lumière simplifiée et sans ombres dynamiques. Il est plus lent et moins détaillé.

## Vérifications

Syntaxe des modules et ressources locales vérifiées. Dans le navigateur compatible : assemblage, accueil, visite guidée, déplacement au scroll, télévision → biographie, ordinateur → 11 cartes, filtre Développement → 5 projets, ouverture Finity, passage aux compétences et accès au PDF vérifiés.

Le navigateur cloud n’active pas WebGL. Les effets GPU, les ombres et les performances matérielles ne sont pas validés dans cet environnement ; le mode Canvas compatible permet la visite avec une qualité simplifiée. Le tactile doit être confirmé sur un appareil réel.

## Inspirations

Navigation spatiale et entrée dans un univers : https://itomdev.com/ et https://nomadiichorse.com/.
Ruban de cartes : Looksrare NFT Cards de Renat Muratshin / Renua, https://dribbble.com/shots/23641913-Looksrare-NFT-cards. Les interactions sont recréées ; aucun média de ces références n’est copié.

## Déploiement GitHub / Vercel

La source servie se trouve dans `public/atelier/`. Vite la copie dans `dist/atelier/` lors de `npm run build`. Vercel sert son index à la racine du domaine ; l’ancienne interface React reste accessible à `/home`, `/about`, `/projects` et `/tools`. Les chemins de ressources de l’atelier sont ancrés à `/atelier/`. Les mentions `dist/` ci-dessus se rapportent à la distribution autonome d’origine.

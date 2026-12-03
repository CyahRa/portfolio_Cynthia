# L’atelier des idées — Cynthia

Identité originale : bleu pétrole, corail, lavande, arche derrière le bureau, mobile sculptural et fil lumineux au sol. La scène autonome est dans `public/atelier/`. Elle utilise Three.js 0.180.0 fourni localement, sans CDN, ainsi que les modèles GLB et les médias du portfolio.

## Visite et interactions

L’appartement se construit au chargement. Le bouton d’entrée lance six étapes : télévision pour la présentation, cadres pour le parcours, ordinateur pour les projets, livres pour les compétences, document pour le CV, téléphone pour les réseaux sociaux.

Le défilement, le glissement vertical, les boutons précédent/suivant et les repères de progression déplacent la caméra vers chaque objet. Le menu Explorer donne un accès direct aux rubriques ; Explorer librement permet de parcourir la scène sans suivre les étapes. Vue d’ensemble ramène au plan général et à l’accueil. Les cadrages guidés sont à hauteur des yeux ; la parallaxe de souris reste légère.

L’ordinateur déploie les 11 projets dans une galerie courbe au milieu de l’appartement. Cinq cartes sont visibles sur grand écran, trois sur petit écran, avec le projet choisi au centre. Les commandes et le défilement parcourent la collection. La pièce reste visible ; les sculptures remontent pour dégager les visuels. Le survol soulève et agrandit légèrement les cartes. Le clic ouvre une fiche avec description, outils et lien réel : panneau latéral sur grand écran, dialogue adapté aux petits écrans. Les filtres Tous, UX/UI et Développement ainsi qu’une liste HTML complètent la galerie.

Les flèches servent à avancer dans la scène ou la galerie ; Échap ferme les fiches et revient à l’atelier. Les dialogues conservent le focus clavier. Le lit et la commande jour/nuit changent l’ambiance. Les préférences système de réduction des animations sont respectées.

## Modifier le contenu

`public/atelier/assets/portfolio/content.json` centralise les 11 projets, 7 étapes du parcours, 21 compétences, photos, liens sociaux et CV. Les données proviennent du portfolio public de Cynthia ; le CV original provient du fichier `dist/cv.pdf` de ce dépôt avant l’intégration.

Le manifeste `portfolio-source-manifest.json` documente la provenance et les différences de dates entre le site et le PDF. Les deux sources sont conservées sans inventer de réconciliation. Aucun prix n’est attribué à la participation Frontend Award 2023.

- `PortfolioUI.js` : rubriques, dialogues, filtres et guidage.
- `RoomTour.js` : cadrages, parcours de caméra et parallaxe.
- `PortfolioContent.js` : chargement du contenu et textures des cartes.
- `app.js` : scène, modèles et interactions.
- `AtelierWorld.js` : géométrie originale, finitions et sculptures animées.
- `atelier-theme.css` : identité visuelle, galerie et panneaux adaptatifs.
- `clipNearPlane.js` : découpe des triangles du mode Canvas lorsque la caméra entre dans la pièce.
- `portfolio.css` : interface, affichage mobile et impression du CV.

## Modèles et licences

Les modèles fournis représentent l’appartement White-room1, le lit et ses chevets, le canapé Chou, la table basse Flippa, la télévision Tele, le bureau, la chaise, le portable et la plante. Le canapé fait face à la télévision murale, la porte est à sa gauche, et la table basse est entre le canapé et la télévision. Le lit est posé à partir des sommets réels de sa géométrie et reçoit une ombre de contact.

Les textures sont réduites à 1024 pixels ; certains modèles sont simplifiés pour le web. Les crédits et licences CC BY / CC BY-NC sont conservés dans `public/atelier/credits.html` et les fichiers JSON de crédits dans `public/atelier/assets/`. La licence Three.js est dans `public/atelier/vendor/THREE-LICENSE.txt`.

## Construction et publication

`npm run build` compile le portfolio React et copie les fichiers publics dans `dist/`. Le plugin `atelier-production-entry` de `vite.config.ts` conserve l’index React sous `dist/classic.html`, puis remplace `dist/index.html` par celui de l’atelier. Cette étape garantit que la racine du domaine affiche la scène, même quand les fichiers statiques passent avant les réécritures Vercel.

Les routes `/home`, `/about`, `/projects` et `/tools` utilisent `classic.html`. `/atelier` ouvre également la scène. Les ressources de celle-ci sont ancrées à `/atelier/` grâce à la balise `base`.

## Vérifications et limites

La compilation TypeScript/Vite, les chemins locaux, les modèles GLB, le PDF et l’égalité entre les sources de l’atelier et leur copie de production ont été vérifiés. Les cibles des réécritures Vercel sont contrôlées dans le dossier construit.

Pour cette version colorée, les vérifications dans le navigateur compatible couvrent l’accueil, les étapes de visite, le défilement des projets, le filtre Développement (5 résultats), les fiches Diafrique et IINB, ainsi qu’un viewport de 390 × 844 pixels. Le viewport étroit ne simule pas un vrai appareil tactile.

Les vérifications précédentes couvraient également : assemblage, accueil, visite guidée, déplacement au scroll, télévision et biographie, ordinateur et 11 cartes, filtre Développement et 5 projets, ouverture Finity, compétences et accès au PDF.

Le navigateur cloud utilisé pour ces contrôles n’active pas WebGL. Le mode Canvas compatible conserve les modèles et les interactions avec un éclairage simplifié et sans ombres dynamiques ; il est plus lent et moins détaillé. Les effets GPU et le geste tactile sur un appareil réel n’y ont pas été vérifiés. La découpe au plan proche corrige la disparition du sol lorsque la caméra passe à l’intérieur ; `node scripts/check-near-plane.mjs` contrôle les cas entièrement visibles, entièrement masqués, traversants et l’interpolation UV.

## Inspirations

Navigation spatiale : https://itomdev.com/ et https://nomadiichorse.com/.
Ruban de cartes : Looksrare NFT Cards de Renat Muratshin / Renua, https://dribbble.com/shots/23641913-Looksrare-NFT-cards. Les interactions sont recréées ; aucun média de ces références n’est copié.

La vidéo de référence ITom guide le rythme spatial ; Antonio Scirica (https://www.antonioscirica.com/) inspire la hiérarchie typographique et la lisibilité des projets. La disposition, les géométries, les couleurs et les interactions sont propres à cet atelier. Aucun asset de ces sites n’est intégré.

# C'est les ténèbres — plugin d'accessibilité pour Penpot

## Installation
- [ ] Node.js ≥ 18
- [ ] `npm run build` → génère `dist/` (build recommandé par Penpot)
- [ ] `npm start` → construit puis sert `dist/` sur http://localhost:4400 (avec CORS)
- [ ] Dans Penpot : `Ctrl + Alt + P` → coller `http://localhost:4400/manifest.json` → Installer
- [ ] Docker self-hosted : si le gestionnaire de plugins n'apparaît pas, ajouter `enable-plugins` à `PENPOT_FLAGS` (frontend)
- [ ] Pour l'équipe : héberger `dist/` sur un serveur interne et partager l'URL du manifest

## Interface « Lanterne » (v3)
- Thème sombre, police Atkinson Hyperlegible (conçue pour la basse vision) et Jersey 10 pour le nom, toutes deux embarquées
- Header avec la bascule **WCAG / APCA** : une seule lecture à la fois, mémorisée
- Trois outils dans le menu : **Contraste**, **Lisibilité** et **Rapport**, avec point rouge sur l'outil quand il détecte un problème
- Portée : la sélection courante — un calque (texte, icône, forme) ou deux (premier plan + fond)

## Fonctions
| Onglet | Ce qu'il fait |
|---|---|
| Contraste | Paire « premier plan + fond » détectée automatiquement (ou imposée par une sélection de 2 calques) · jauge WCAG 2.2 (AA / AAA, pour texte normal, grand texte et composants d'interface, affichés simultanément) ou APCA (minimum + recommandé) · édition manuelle des couleurs, inversion fg/fond · échantillonnage des pixels du fond quand il est en image ou dégradé (pire cas sous le texte) · en cas d'échec AA, **couleur corrigée suggérée** (la plus proche, en distance perceptuelle OKLab, parmi les tokens et couleurs de bibliothèque actifs, qui atteint AA puis AAA) avec bouton **Appliquer** · **Vérifier Dark/Light** : compare le contraste de la paire courante sous deux thèmes de tokens du fichier (le thème actif est restauré après coup) |
| Lisibilité | Histogramme des tailles de texte (alerte sous 12 px, vigilance sous 14 px) · texte alternatif des images : description, drapeau « décorative », sélection du calque sur le canvas |
| Rapport | Tableau des résultats de la portée courante (contraste + texte alternatif) · export en **Markdown** ou **CSV**, téléchargé localement — aucune donnée n'est envoyée à l'extérieur |

## Données
Stockées en `sharedPluginData`, espace de noms `a11y` (clés : `alt`, `decorative`) — lisibles par d'autres plugins ou par un export. Les clés des versions précédentes (`heading`, `landmark`, `focusOrder`…) restent dans les fichiers mais ne sont plus lues ni écrites.

## Limites connues
- Fond détecté par l'ordre des calques ; en cas de doute, sélectionner 2 calques.
- Dégradés et images : utiliser « Échantillonner les pixels ».
- Les tokens sont lus depuis les sets actifs ; la liste de couleurs suggérées est chargée une fois par session (recharger le plugin après avoir ajouté des tokens/couleurs).
- « Appliquer » remplace tout le remplissage (ou le trait) du calque par une couleur unie.
- « Vérifier Dark/Light » bascule réellement le thème actif du fichier le temps du calcul : en multi-utilisateur, les autres personnes connectées peuvent voir le changement furtivement.
- Pas d'IA (alt text, suggestions).
- Permission `library:read` requise pour la couleur suggérée et la comparaison Dark/Light (Penpot redemandera cette permission à la mise à jour).

## Tests
`node test/core.test.js` — calculs WCAG, APCA, espace OKLab, simulations, cibles, titres.

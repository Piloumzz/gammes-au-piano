# Gammes au piano

Application web d'entraînement aux gammes et arpèges au piano : un seul fichier HTML, JavaScript natif, aucune dépendance, aucune requête réseau.

Ouvrir `index.html` dans un navigateur récent (Chrome, Edge, Firefox, Safari). Le MIDI demande Chrome ou Edge.

## Installer comme une application

L'application est une PWA : manifeste, icônes et service worker (fonctionnement hors ligne après la première visite).

- **Chrome / Edge (ordinateur, Android)** : bouton **Installer** en haut à droite. L'app s'ouvre ensuite dans sa propre fenêtre, sans barre d'adresse.
- **iPhone / iPad** : Safari, **Partager**, puis **Sur l'écran d'accueil**.
- **Plein écran** : bouton à côté de « Installer » (Échap pour sortir).

L'installation exige une page servie en **https** : elle ne fonctionne pas depuis un fichier ouvert localement. Pour la publier gratuitement avec GitHub Pages (dépôt public) : Settings, Pages, « Deploy from a branch », branche `main`, dossier `/`.
Pour tester en local : `python3 -m http.server`, puis http://localhost:8000.

## Fonctions

- **Gammes** : majeure, mineures naturelle, harmonique et mélodique, modes (dorien, phrygien, lydien, mixolydien, locrien), pentatoniques, blues, chromatique, par tons. Orthographe musicale exacte (enharmoniques, armures, doubles altérations).
- **Exercices** : gamme ou arpège (accord de tonique), 1 ou 2 octaves, montée, descente ou aller-retour.
- **Mains** : main droite, main gauche, ou les deux, en mouvement parallèle (à l'octave) ou contraire (départ à l'unisson).
- **Doigtés** : affichés seulement là où la convention est sûre (majeures, mineures naturelle et harmonique sur 10 toniques, chromatique). Rien pour les arpèges, les modes et les tonalités non vérifiées.
- **Accompagnement** (une main) : accords diatoniques I-IV-V, par degré ou libre, voicing au renversement le plus proche.
- **Visualisation** : clavier animé, anatomie de la gamme (degrés, écarts, accords, doigtés), portée ou grand-portée.
- **Quiz** : à la souris, au clavier d'ordinateur ou en MIDI ; essai en rythme avec décompte, mesure de l'écart au temps, biais « tu presses / tu traînes » ; progression enregistrée localement (`localStorage`) ; tirage au hasard pondéré vers les tonalités non maîtrisées.

## Choix techniques

- **Audio** : Web Audio, synthèse additive, ordonnanceur à anticipation calé sur `AudioContext.currentTime`.
- **Timing du quiz** : les frappes sont horodatées par `event.timeStamp`, puis reportées sur l'horloge audio par `AudioContext.getOutputTimestamp()`. La gigue du thread principal et la latence de sortie sortent ainsi de la mesure. La latence d'entrée du périphérique, elle, n'est pas compensée.
- **État** : tout changement passe par `update()`, qui recalcule les dérivés puis ne redessine que les zones concernées.
- **Sécurité** : les chaînes d'origine externe (noms de périphériques MIDI, erreurs) sont échappées avant insertion. Les réglages relus depuis `localStorage` sont validés (types et listes de valeurs). Le MIDI est demandé sans sysex.
- **Accessibilité** : rôles ARIA, focus visible, clavier SVG en tabulation itinérante (flèches, Entrée, Espace). Le raccourci Espace ne s'applique que si aucun contrôle n'a le focus. `prefers-reduced-motion` et `prefers-reduced-transparency` sont respectés.
- **Mobile** : barre de transport fixe en bas d'écran, cartes repliables, clavier pleine largeur.

## Limites connues

- Son de synthèse (proche d'un orgue doux), pas d'échantillons de piano.
- Le quiz vérifie les notes, pas les doigts.
- Doigtés d'arpèges, des modes et de certaines mineures (Mi♭/Ré♯, Si♭) : non fournis, à voir avec un enseignant.
- Étiquettes du clavier d'ordinateur : devinées d'après la langue du navigateur, puis corrigées à la première frappe de chaque touche (ou d'emblée sur Chrome et Edge via l'API Keyboard).

## Licence

Code sous licence MIT (voir [LICENSE](LICENSE)).

La police embarquée est un sous-ensemble de [Noto Music](https://github.com/notofonts/music), Copyright 2022 The Noto Project Authors, sous SIL Open Font License 1.1 (voir [OFL.txt](OFL.txt)).

# Architecture

Objectif de ce document : pouvoir expliquer le code en dix minutes, et savoir où intervenir.

## Vue d'ensemble

Application statique : `index.html` charge `css/app.css` et un seul point d'entrée, `js/main.js` (module ES). Pas de
framework, pas d'étape de build. Le navigateur résout lui-même le graphe de modules.

```
                 ┌────────────┐
  événements ──▶ │  main.js   │  clics délégués (data-act), démarrage
                 └─────┬──────┘
          ┌────────────┼──────────────┬─────────────┐
          ▼            ▼              ▼             ▼
     input.js      player.js       quiz.js       calib.js / backup.js / pwa.js
  (clavier, MIDI)  (lecture)    (essai, mesure)  (fonctions annexes)
          │            │              │
          └──────┬─────┴──────┬───────┘
                 ▼            ▼
             state.js      audio.js            ← état mutable, son
                 │
       ┌─────────┼──────────┐
       ▼         ▼          ▼
   theory.js  settings.js  analysis.js        ← modules PURS (testés sous Node)
                 
   ui.js / keyboard.js / dom.js               ← rendu
```

## Modules

| Module | Rôle | Pur ? |
|---|---|---|
| `theory.js` | Gammes, orthographe des notes, accords diatoniques, doigtés, construction d'un exercice (`buildExercise`) | oui |
| `settings.js` | Valeurs par défaut, validation des réglages et statistiques relus, format de sauvegarde | oui |
| `analysis.js` | Statistiques d'un essai : médiane, écart au temps, vélocité, legato, calibration | oui |
| `state.js` | État global `S` (réglages + état courant), dérivés `D`, statistiques, persistance | non |
| `audio.js` | Contexte Web Audio, échantillons de piano, synthé de repli, clic, conversion d'horloge | non |
| `player.js` | Ordonnanceur de lecture et décompte | non |
| `quiz.js` | Essai : réception des frappes, comparaison, résultat, records | non |
| `input.js` | Clavier d'ordinateur (disposition détectée), Web MIDI | non |
| `keyboard.js` | Clavier SVG, navigation au clavier (tabulation itinérante) | non |
| `ui.js` | `update()` et tout le rendu HTML des cartes | non |
| `stage.js` | Mode pupitre, retour en direct (avance/retard, fausse note), verrou d'écran allumé | non |
| `calib.js`, `backup.js`, `pwa.js` | Calibration de latence, export/import, installation | non |

Règle : **la logique qui peut se tromper sans navigateur vit dans un module pur**. C'est elle qui porte les tests
unitaires (`tests/theory.test.js`), rapides et déterministes. Le reste est couvert par Playwright.

## Flux de données

1. Une action (clic, touche, réglage) appelle `update({clé: valeur})` (`ui.js`).
2. `update` fusionne dans `S`, recalcule les dérivés `D = buildExercise(S)` (séquence de notes, accords, bornes),
   sauvegarde les réglages, puis consulte la table `PARTIAL` : chaque clé de réglage y liste les zones d'écran à
   redessiner. Une clé absente de la table force un rendu complet (choix sûr par défaut).
3. Le rendu écrit du HTML par gabarits ; `setHTML` n'écrit dans le DOM que si la chaîne a changé.

Pourquoi pas un framework : quelques centaines de nœuds, aucune liste longue ; un rendu ciblé par zone suffit et
reste lisible sans outillage.

## Temps et audio

C'est la partie la plus délicate, et celle qui justifie le projet.

- **Lecture** (`player.js`) : ordonnanceur à anticipation. Un `setInterval` de 25 ms programme sur l'horloge audio
  toutes les notes des 100 ms à venir. Le son ne dépend donc pas de la régularité du thread principal ; l'animation
  suit séparément par `requestAnimationFrame`.
- **Mesure des frappes** (`audio.js: evTime`) : chaque frappe est datée par `event.timeStamp` (posé par le navigateur
  à la réception, avant le handler), puis convertie sur l'horloge audio grâce à `AudioContext.getOutputTimestamp()`,
  qui relie les deux horloges au niveau du haut-parleur. Comparer une frappe au temps entendu devient une soustraction
  sur une même horloge.
- **Ce qui reste** : la latence d'entrée du périphérique (Bluetooth, USB, écran tactile). Elle se mesure par la
  calibration (`calib.js`) : médiane des écarts sur 12 temps, soustraite ensuite à chaque mesure. Médiane et non
  moyenne, pour qu'une frappe ratée ne fausse pas la compensation.
- **Échantillons** : 30 fichiers, un tous les 3 demi-tons ; une note est jouée depuis l'échantillon le plus proche,
  transposé d'au plus ±1 demi-ton. Le début de chaque fichier est analysé pour démarrer la lecture sur l'attaque :
  mesuré sous Chromium, le silence résiduel va de 0 à 6 ms selon la note ; un décodeur qui ne retirerait pas le
  délai de l'encodeur MP3 en ajouterait davantage. Le recalage rend le résultat indépendant du décodeur.

## Jouer à l'instrument

- **Pédale** : contrôleur MIDI 64 avec hystérésis (enfoncée à 64, relevée sous 40), pour qu'une demi-pédale qui oscille
  autour du seuil ne déclenche pas plusieurs relances.
- **Relance par la tonique** : une seconde de garde après la fin de l'essai, parce que la dernière note d'un
  aller-retour est justement la tonique.
- **Volumes** : trois `GainNode` (notes, accords, métronome) devant le bus principal ; courbe quadratique. Le curseur
  met à jour l'état sans redessiner sa carte, sinon le glisser serait interrompu à chaque valeur.
- **Fausse note** : le flash est retiré par minuterie et non en fin d'animation, pour rester visible quand le système
  demande de réduire les animations.
- **Écran allumé** : `navigator.wakeLock` est demandé après un geste, relâché d'office quand l'onglet est masqué,
  redemandé au retour.

## Persistance et confiance

`localStorage` est partagé par toutes les pages de l'origine `piloumzz.github.io` : il est relu comme une entrée
hostile (voir [SECURITY.md](../SECURITY.md)). Tout passe par `sanitizeSettings` / `sanitizeStats` au chargement et à
l'import ; les fonctions ne lèvent jamais d'exception et retombent sur les valeurs par défaut.

## Hors ligne

`sw.js` : préchargement de l'application à l'installation, puis **réseau d'abord** (délai 4 s, repli sur le cache)
pour que les mises à jour arrivent sans manipulation, et **cache d'abord** pour `samples/` (fichiers immuables).
Changer le nom du cache (`gammes-vN`) purge l'ancien à l'activation.

## Tests

| Fichier | Contenu |
|---|---|
| `tests/theory.test.js` | Unitaires Node : orthographe, accords, validation, statistiques |
| `tests/app.test.js` | Bout en bout : combinaisons de réglages, quiz à deux mains, entrée MIDI hostile, CSP, hors ligne |
| `tests/features.test.js` | Montée en tempo, vélocité et legato, calibration, export/import piégé, chargement des échantillons |
| `tests/a11y.test.js` | axe-core sur quatre formats, débordements, cibles tactiles |

`tools/contrast.mjs` mesure les contrastes réels (rendu dans un canvas) plutôt que de les calculer depuis le CSS,
parce que les fonds sont translucides.

## Dette technique assumée

- **Dépendances circulaires** entre modules (`ui` ↔ `quiz` ↔ `player`, `input` ↔ `keyboard`). Elles fonctionnent
  parce que les modules ES exposent des liaisons vivantes et que rien n'est appelé pendant l'évaluation des modules,
  mais elles rendent l'ordre de chargement fragile. Piste : un petit bus d'événements, `ui.js` s'abonnant aux
  changements plutôt qu'être appelé.
- **`innerHTML` par gabarits** avec échappement manuel : correct aujourd'hui, mais repose sur la discipline. Piste :
  Trusted Types.
- **`update()` ne valide pas** ce qu'on lui passe (seuls les chemins de chargement le font) : un appel interne avec
  une valeur inconnue casse le rendu. Acceptable tant que seuls les contrôles de l'interface l'appellent.

# Gammes au piano

[![tests](https://github.com/Piloumzz/gammes-au-piano/actions/workflows/tests.yml/badge.svg)](https://github.com/Piloumzz/gammes-au-piano/actions/workflows/tests.yml)

**Démo : <https://piloumzz.github.io/gammes-au-piano/>** (installable comme application, fonctionne hors ligne)

Application web d'entraînement aux gammes et arpèges au piano : on voit la gamme, on l'entend, puis on la joue
(souris, clavier d'ordinateur ou clavier MIDI) et l'application mesure la justesse, le rythme et le toucher.
JavaScript natif en modules ES, aucune dépendance à l'exécution, aucune donnée envoyée nulle part.

![Bureau, thème clair : La mineure harmonique, deux mains, grand-portée](docs/screenshots/bureau-clair.png)

![Mode pupitre : note suivante, doigté et retour « dans le temps » en très gros, lisibles depuis le clavier](docs/screenshots/pupitre.png)

| Essai en rythme au clavier MIDI (thème sombre) | Téléphone |
|---|---|
| ![Résultat d'un essai : écart moyen, vélocité, legato, proposition de monter le tempo](docs/screenshots/essai-rythme-sombre.png) | <img src="docs/screenshots/telephone.png" alt="Vue téléphone" width="260"> |

## Ce que ce projet montre

Je suis étudiant en cybersécurité (orientation SOC / Blue Team). Ce projet n'est pas un projet de sécurité, mais il est
construit comme je voudrais qu'un logiciel le soit :

- **Modèle de menace explicite, même pour une petite appli** ([SECURITY.md](SECURITY.md)) : toutes les pages de
  `*.github.io` d'un même compte partagent une origine, donc un même `localStorage`. Tout ce qui en est relu est traité
  comme une entrée hostile : validation par liste blanche, bornes, `Object.hasOwn` (une gamme stockée valant
  `"constructor"` faisait planter le démarrage ; trouvé par un test, corrigé). Même traitement pour le fichier de
  sauvegarde importé et pour les noms de périphériques MIDI.
- **Défense en profondeur côté navigateur** : CSP stricte (`default-src 'none'`, aucun script inline, aucun
  `eval`), `referrer` coupé, MIDI demandé sans sysex, échappement systématique avant toute insertion HTML.
  Les limites sont écrites noir sur blanc (une CSP en `<meta>` ne peut pas porter `frame-ancestors`).
- **Supply chain** : zéro dépendance livrée à l'utilisateur ; outils de développement épinglés à la version exacte,
  `package-lock.json` versionné, `npm audit` en CI, actions GitHub épinglées par SHA de commit, jeton CI en lecture
  seule. Les échantillons audio tiers sont tracés (source, licence, transformation exacte).
- **Tests qui attaquent l'appli** : 37 tests (unitaires `node:test` et bout en bout Playwright), dont un import de
  sauvegarde contenant une clé `__proto__`, un `localStorage` corrompu, un nom MIDI contenant du HTML, l'absence de
  violation CSP, le fonctionnement hors ligne, et un audit d'accessibilité axe-core sur quatre formats d'écran.
- **Mesure plutôt qu'impression** : le timing du quiz est mesuré sur l'horloge audio, pas sur celle du thread
  principal ; la latence d'entrée se calibre ; les contrastes sont mesurés par un script (`npm run contrast`),
  pas estimés à l'œil.
- **Documentation d'architecture** ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)) : flux de données, choix et dette
  technique assumée.

Développé avec une IA (Claude) comme binôme : les commits co-écrits le mentionnent. Les choix sont documentés pour
pouvoir être expliqués et défendus, pas seulement livrés.

## Fonctions

- **Gammes** : majeure, mineures naturelle, harmonique et mélodique, modes (dorien, phrygien, lydien, mixolydien,
  locrien), pentatoniques, blues, chromatique, par tons. Orthographe musicale exacte (enharmoniques, armures,
  doubles altérations).
- **Exercices** : gamme ou arpège, 1 ou 2 octaves, montée, descente ou aller-retour ; main droite, gauche ou les
  deux, en mouvement parallèle ou contraire.
- **Son** : piano échantillonné (Salamander Grand Piano), repli sur un synthé tant que les échantillons ne sont pas
  chargés.
- **Doigtés** : affichés seulement là où la convention est sûre (majeures, mineures naturelle et harmonique sur
  10 toniques, chromatique).
- **Accompagnement** (une main) : accords diatoniques I-IV-V, par degré ou libre.
- **Visualisation** : clavier animé, anatomie de la gamme (degrés, écarts, accords, doigtés), portée ou grand-portée.
- **Quiz** : notes justes, puis essai en rythme avec décompte : écart moyen au temps, « tu presses / tu traînes »,
  au MIDI vélocité moyenne et régularité, pourcentage de notes liées. Un essai propre propose de monter le tempo
  (+4 bpm), le record de tempo propre est conservé par tonalité.
- **Jouer à l'instrument** :
  - *mode pupitre* : plein écran, réglages masqués, note suivante, doigté et avancement en très gros, lisibles à
    70 cm ; Échap pour sortir ;
  - *mains libres* au MIDI : la pédale de sustain lance ou relance un essai en rythme ; rejouer la tonique relance un
    essai libre terminé ;
  - *retour en direct* à chaque note : « dans le temps », « en avance 40 ms », « en retard 60 ms », et flash rouge sur
    le bord de l'écran à chaque fausse note ;
  - décompte géant au-dessus du clavier, écran maintenu allumé (API Wake Lock, si le navigateur la propose) ;
  - volumes séparés : piano, accords, métronome.
- **Calibration de la latence** : on tape sur 12 clics, la médiane des écarts devient la compensation.
- **Progression** : enregistrée localement, exportable et réimportable en JSON ; tirage au hasard pondéré vers les
  tonalités non maîtrisées.

## Lancer en local

Les modules ES ne se chargent pas depuis `file://` : il faut un serveur.

```bash
npm run serve
```

Puis <http://localhost:8000>. Le MIDI demande Chrome ou Edge ; l'installation comme application demande https
(GitHub Pages) ou `localhost`.

Développement :

```bash
npm ci
```

```bash
npm run check
```

(`check` = ESLint puis l'ensemble des tests ; Playwright utilise Chromium.)

## Installer comme une application

- **Chrome / Edge (ordinateur, Android)** : bouton **Installer** en haut à droite.
- **iPhone / iPad** : Safari, **Partager**, puis **Sur l'écran d'accueil**.
- **Plein écran** : bouton à côté de « Installer » (Échap pour sortir).

Les mises à jour arrivent seules : le service worker passe par le réseau d'abord et ne sert le cache qu'hors ligne.

## Limites connues

- Une seule couche de vélocité d'échantillons : le jeu doux est simulé (niveau et filtre), pas enregistré.
- Le quiz vérifie les notes et le rythme, pas les doigts.
- Doigtés d'arpèges, des modes et de certaines mineures (Mi♭/Ré♯, Si♭) : non fournis, à valider avec un enseignant.
- Performance non mesurée sur un téléphone d'entrée de gamme réel (seulement en émulation).
- Pas de MIDI sur iPhone et iPad (Safari ne le propose pas) : l'appli le signale, il reste l'écran tactile.
- La portée est un schéma coloré, pas une partition gravée (pas de hampes ni de mesures).
- Sur ordinateur, la colonne de droite défile pour atteindre « Jouer avec » et « Volumes ».

## Licences

- Code : MIT ([LICENSE](LICENSE)).
- Police : sous-ensemble de [Noto Music](https://github.com/notofonts/music), SIL Open Font License 1.1 ([OFL.txt](OFL.txt)).
- Échantillons : Salamander Grand Piano V3 d'Alexander Holm, CC BY 3.0, modifiés ([samples/LICENSE.md](samples/LICENSE.md)).

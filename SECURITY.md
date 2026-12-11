# Sécurité

Application statique (HTML, CSS, JavaScript) servie par GitHub Pages. Pas de serveur applicatif, pas de compte,
pas de télémétrie : aucune donnée ne quitte le navigateur.

## Signaler un problème

Ouvrir une *issue* sur le dépôt, ou, pour un problème qui ne doit pas être public, utiliser
« Report a vulnerability » (onglet *Security* du dépôt) si l'option est activée.

## Modèle de menace

| Actif | Où | Ce qui pourrait mal tourner |
|---|---|---|
| Réglages et progression | `localStorage` de l'origine `piloumzz.github.io` | lecture ou altération par une autre page de la même origine |
| Le DOM de l'appli | navigateur | injection HTML/JS (XSS) via une donnée externe |
| Le périphérique MIDI | Web MIDI | envoi de messages système (sysex) au matériel |
| Le code livré | GitHub Pages, service worker | dépendance ou action CI compromise ; cache qui sert une vieille version |

### Entrées non fiables

1. **`localStorage`.** Toutes les pages `*.github.io` d'un même compte partagent une **origine**, donc un même
   stockage : n'importe quel autre dépôt publié sous `piloumzz.github.io` peut lire et écrire ces clés. Elles sont
   donc traitées comme une entrée hostile (`js/settings.js`) :
   - liste blanche de clés et de valeurs (`ENUMS`), types et bornes numériques vérifiés ;
   - `Object.hasOwn` pour tout identifiant utilisé comme clé de table (sinon `"constructor"` ou `"__proto__"`
     passent un test `TABLE[x]`) ;
   - clés de statistiques contrôlées par expression régulière, nombre d'entrées plafonné (`MAX_STATS`) ;
   - jamais d'exception : en cas de doute, valeur par défaut.
   Conséquence acceptée : une autre page de l'origine peut **lire** la progression. Elle ne contient rien de
   personnel. Un vrai cloisonnement demanderait un domaine dédié.
2. **Fichier de sauvegarde importé** : taille plafonnée (512 Ko) avant lecture, `JSON.parse` puis la même
   validation que ci-dessus, confirmation avant d'écraser.
3. **Noms de périphériques MIDI et messages d'erreur** : chaînes contrôlées par un tiers, échappées par `esc()`
   avant toute insertion HTML. Un test injecte un nom contenant du HTML.
4. **Messages MIDI** : seuls note-on et note-off sont interprétés (canal masqué par `& 0xf0`) ; tout autre message
   est ignoré. Une note hors clavier est simplement sans effet.

### Défense en profondeur

- **CSP** (en `<meta>`, voir `index.html`) : `default-src 'none'`, scripts et styles du seul domaine, pas de script
  inline, pas d'`eval`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`. `style-src-attr
  'unsafe-inline'` reste autorisé pour les attributs `style` (couleurs de degré, opacités, grilles calculées) : pas d'exécution de
  code possible par ce biais, mais une injection pourrait altérer l'affichage.
- **Referrer** coupé (`no-referrer`).
- **Web MIDI sans sysex** : moindre privilège, pas d'écriture de firmware ou de configuration sur le matériel.
- **Service worker** : réseau d'abord, cache seulement hors ligne, pour qu'un correctif publié arrive sans attendre.
  Les échantillons audio (immuables) sont en cache d'abord.

### Limites connues

- Une CSP posée en `<meta>` ne peut pas porter `frame-ancestors`, `report-uri` ni `sandbox` : l'appli peut être
  intégrée dans une iframe tierce (risque de *clickjacking* faible : aucune action sensible). GitHub Pages ne permet
  pas d'en-têtes HTTP personnalisés ; un hébergement qui le permet corrigerait ce point.
- L'insertion HTML passe par des gabarits de chaînes et `innerHTML`, avec échappement manuel. Une étape suivante
  serait d'imposer **Trusted Types** (`require-trusted-types-for 'script'`) pour que le navigateur refuse toute
  insertion non passée par une politique.
- Pas d'intégrité de sous-ressource (SRI) : inutile tant que tout est servi depuis la même origine.

## Chaîne d'approvisionnement

- Aucune dépendance livrée à l'utilisateur.
- Dépendances de développement (ESLint, Playwright, axe-core) épinglées à la version exacte, `package-lock.json`
  versionné, installées par `npm ci`, `npm audit` en CI.
- Actions GitHub épinglées par SHA de commit, `permissions: contents: read`, `persist-credentials: false`.
- Ressources tierces (police, échantillons) copiées dans le dépôt, avec source, licence et transformation
  documentées (`OFL.txt`, `samples/LICENSE.md`).

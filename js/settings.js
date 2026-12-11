// Réglages et progression : valeurs par défaut et validation stricte de toute donnée venue de l'extérieur
// (localStorage, fichier importé). Module pur, testé sous Node.
// Rappel du modèle de menace : sur GitHub Pages, toutes les pages de piloumzz.github.io partagent la même
// origine, donc le même localStorage. Ce qu'on y relit est traité comme une entrée non fiable.
import { SC } from "./theory.js";
import { clamp } from "./util.js";

export const DEFAULTS = {
  tonic: 0, scale: "major", oct: 1, dir: "both", mode: "listen", nota: "fr", bpm: 80,
  sound: true, loop: false, help: true, acc: "simple", hand: "right", motion: "parallel", ex: "scale", sev: false, freeIdx: 0,
  enh: "auto", metro: false, countin: true, panel: "anat", pckeys: true, midiEcho: true,
  latency: 0, // ms soustraites des écarts mesurés en quiz (calibration)
  pedal: true, // pédale de sustain MIDI : relance un essai en rythme (mains libres)
  wake: true, // empêche la mise en veille de l'écran pendant l'utilisation
  volPiano: 80, volAcc: 80, volMetro: 80, // volumes 0 à 100 (80 = niveau d'origine)
  fold: { scale: true, chords: true, inputs: true, vol: true }, // cartes repliées sur téléphone
};
// Valeurs admises : un réglage hors liste (ancienne version, édition manuelle, fichier modifié) revient au défaut.
export const ENUMS = {
  oct: [1, 2], dir: ["up", "down", "both"], mode: ["listen", "quiz"], nota: ["fr", "en"], acc: ["off", "simple", "degree", "free"],
  hand: ["right", "left", "both"], motion: ["parallel", "contrary"], ex: ["scale", "arp"], enh: ["sharp", "auto", "flat"], panel: ["anat", "staff", "about"],
};
const FOLD_KEYS = ["tonic", "scale", "settings", "chords", "inputs", "vol"];
const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);

// Ne retient que les clés connues, du bon type, dans les bornes. Jamais d'exception : au pire, les défauts.
export function sanitizeSettings(s) {
  const out = { ...DEFAULTS, fold: { ...DEFAULTS.fold } };
  if (!isObj(s)) return out;
  for (const k of Object.keys(DEFAULTS)) {
    if (k !== "fold" && Object.hasOwn(s, k) && typeof s[k] === typeof DEFAULTS[k]) out[k] = s[k];
  }
  for (const k in ENUMS) if (!ENUMS[k].includes(out[k])) out[k] = DEFAULTS[k];
  // hasOwn et non SC[x] : "constructor" ou "toString" existent sur tout objet via le prototype.
  if (!Object.hasOwn(SC, out.scale)) out.scale = DEFAULTS.scale;
  if (isObj(s.fold)) for (const k of FOLD_KEYS) if (typeof s.fold[k] === "boolean") out.fold[k] = s.fold[k];
  const int = (x, lo, hi, d) => (Number.isFinite(x) ? clamp(Math.round(x), lo, hi) : d);
  out.tonic = int(out.tonic, 0, 11, 0);
  out.bpm = int(out.bpm, 30, 200, DEFAULTS.bpm);
  out.freeIdx = int(out.freeIdx, 0, 6, 0);
  out.latency = int(out.latency, -300, 300, 0);
  for (const k of ["volPiano", "volAcc", "volMetro"]) out[k] = int(out[k], 0, 100, DEFAULTS[k]);
  return out;
}

/* Progression : une entrée par exercice, clé « gamme|tonique|octaves|sens[|exercice|mains] ». */
const STAT_KEY = /^([a-z]+)\|(\d{1,2})\|([12])\|(up|down|both)(?:\|(scale|arp)\|(1|parallel|contrary))?$/;
// champ : [min, max, entier]
const FIELDS = {
  n: [1, 1e6, true], lastErr: [0, 1e4, true], bestErr: [0, 1e4, true], bestTime: [0, 3600, false],
  lastAcc: [0, 100, true], bestAcc: [0, 100, true], bestBpm: [30, 200, true],
};
export const MAX_STATS = 5000;

// Renvoie { stats, rejected } : les entrées invalides sont écartées une par une, sans faire échouer le reste.
// Les clés passent par une expression régulière stricte : "__proto__" et consorts ne peuvent pas entrer.
export function sanitizeStats(o) {
  const stats = {};
  let rejected = 0;
  if (!isObj(o)) return { stats, rejected };
  const entries = Object.entries(o);
  rejected += Math.max(0, entries.length - MAX_STATS);
  for (const [k, v] of entries.slice(0, MAX_STATS)) {
    const m = STAT_KEY.exec(k);
    if (!m || !Object.hasOwn(SC, m[1]) || Number(m[2]) > 11 || !isObj(v)) { rejected++; continue; }
    const rec = {};
    let ok = true;
    for (const [f, [lo, hi, integer]] of Object.entries(FIELDS)) {
      if (!Object.hasOwn(v, f)) continue;
      const x = v[f];
      if (typeof x !== "number" || !Number.isFinite(x) || x < lo || x > hi || (integer && !Number.isInteger(x))) { ok = false; break; }
      rec[f] = x;
    }
    if (!ok || rec.n == null) { rejected++; continue; }
    stats[k] = rec;
  }
  return { stats, rejected };
}

/* Sauvegarde : fichier JSON exporté puis réimporté par l'utilisateur, éventuellement sur un autre appareil. */
export const BACKUP_APP = "gammes-au-piano", BACKUP_VERSION = 1, MAX_BACKUP_BYTES = 512 * 1024;

export function makeBackup(settings, stats, now = new Date()) {
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exported: now.toISOString(), settings, stats }, null, 1);
}

// Lève une Error au message affichable si le fichier est inutilisable ; sinon renvoie des données assainies.
export function parseBackup(text) {
  if (typeof text !== "string" || text.length > MAX_BACKUP_BYTES) throw new Error("Fichier trop volumineux (512 Ko au plus).");
  let o;
  try { o = JSON.parse(text); } catch { throw new Error("Ce fichier n'est pas du JSON valide."); }
  if (!isObj(o) || o.app !== BACKUP_APP) throw new Error("Ce fichier n'est pas une sauvegarde de Gammes au piano.");
  if (o.version !== BACKUP_VERSION) throw new Error("Version de sauvegarde non prise en charge.");
  const { stats, rejected } = sanitizeStats(o.stats);
  return { settings: isObj(o.settings) ? sanitizeSettings(o.settings) : null, stats, rejected };
}

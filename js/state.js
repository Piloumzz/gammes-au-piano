// État de l'application : réglages persistés (validés à la lecture), progression, dérivés de l'exercice.
import { SC, arpDegs, buildExercise, noteName } from "./theory.js";
import { clamp } from "./util.js";

/* ---------- État ---------- */

export const DEFAULTS = {
  tonic: 0, scale: "major", oct: 1, dir: "both", mode: "listen", nota: "fr", bpm: 80,
  sound: true, loop: false, help: true, acc: "simple", hand: "right", motion: "parallel", ex: "scale", sev: false, freeIdx: 0,
  enh: "auto", metro: false, countin: true, panel: "anat", pckeys: true, midiEcho: true,
  fold: { scale: true, chords: true, inputs: true }, // cartes repliées sur téléphone
};
// Valeurs admises : un réglage stocké hors liste (ancienne version, édition manuelle) revient au défaut.
export const ENUMS = {
  oct: [1, 2], dir: ["up", "down", "both"], mode: ["listen", "quiz"], nota: ["fr", "en"], acc: ["off", "simple", "degree", "free"],
  hand: ["right", "left", "both"], motion: ["parallel", "contrary"], ex: ["scale", "arp"], enh: ["sharp", "auto", "flat"], panel: ["anat", "staff", "about"],
};
export const S = { ...DEFAULTS, fold: { ...DEFAULTS.fold }, step: -1, playing: false };
export const PERSIST = Object.keys(DEFAULTS);
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
(function loadSettings() {
  const s = store.get("gammes-settings-v1", {});
  if (!s || typeof s !== "object") return;
  for (const k of PERSIST) if (k in s && typeof s[k] === typeof DEFAULTS[k] && s[k] !== null) S[k] = s[k];
  for (const k in ENUMS) if (!ENUMS[k].includes(S[k])) S[k] = DEFAULTS[k];
  if (!SC[S.scale]) S.scale = "major";
  if (Array.isArray(S.fold)) S.fold = { ...DEFAULTS.fold };
  S.tonic = clamp(S.tonic | 0, 0, 11); S.bpm = clamp(S.bpm | 0, 30, 200); S.freeIdx = clamp(S.freeIdx | 0, 0, 6);
})();
export const saveSettings = () => store.set("gammes-settings-v1", Object.fromEntries(PERSIST.map((k) => [k, S[k]])));
export let STATS = store.get("gammes-stats-v1", {});
if (!STATS || typeof STATS !== "object") STATS = {};
// Clé historique conservée pour la gamme à une main (compatibilité des scores déjà enregistrés).
export const statKeyFor = (pc) => `${S.scale}|${pc}|${S.oct}|${S.dir}` + (S.ex !== "scale" || S.hand === "both" ? `|${S.ex}|${S.hand === "both" ? S.motion : "1"}` : "");
export const statKey = () => statKeyFor(S.tonic);
export function level(rec) { if (!rec) return 0; if (rec.lastErr === 0 && (rec.bestAcc ?? 0) >= 90) return 3; return rec.lastErr === 0 ? 2 : 1; }
export let D = { ver: 0 };
// Recalcule les dérivés de l'état (séquence, accords, armure…) ; appelé par update() avant tout rendu.
export function derive() {
  if (S.ex === "arp" && !arpDegs(SC[S.scale])) S.ex = "scale"; // chromatique : pas d'arpège
  D = { ver: D.ver + 1, ...buildExercise(S) };
  S.step = Math.min(S.step, D.last); // garde-fou : jamais d'index hors séquence
}
export const nm = (sp) => noteName(sp, S.nota);
export function phaseBounds() {
  const en = S.step >= 0 ? D.seq[S.step].phase : D.seq[0].phase, et = D.et;
  const er = en === "down" && et > 0 ? et - 1 : 0, el = en === "up" && et > 0 ? et - 1 : D.last;
  return { en, er, el };
}
export function currentChord() {
  if (!D.accOn) return null;
  if (S.step >= 0) return D.vseq[S.step];
  if (S.acc === "free") { const set = D.K; const ch = set[Math.min(S.freeIdx, set.length - 1)]; return D.previews[ch.id]; }
  return null;
}

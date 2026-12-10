// État de l'application : réglages persistés (validés à la lecture), progression, dérivés de l'exercice.
import { DEFAULTS, sanitizeSettings, sanitizeStats } from "./settings.js";
import { SC, arpDegs, buildExercise, noteName } from "./theory.js";

/* ---------- État ---------- */
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
// Réglages relus et validés (voir settings.js) ; step et playing ne sont jamais persistés.
export const S = { ...sanitizeSettings(store.get("gammes-settings-v1", {})), step: -1, playing: false };
const PERSIST = Object.keys(DEFAULTS);
export const persistedSettings = () => Object.fromEntries(PERSIST.map((k) => [k, S[k]]));
export const saveSettings = () => store.set("gammes-settings-v1", persistedSettings());
export let STATS = sanitizeStats(store.get("gammes-stats-v1", {})).stats;
export const saveStats = () => store.set("gammes-stats-v1", STATS);
export function replaceStats(stats) { STATS = stats; saveStats(); }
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

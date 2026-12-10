// Quiz : validation des notes jouées, essai en rythme, résultats et progression.
import { cancelVoices, click, ensureAudio, evTime, playChord, tone } from "./audio.js";
import { flash, shake } from "./keyboard.js";
import { startFrames, stopPlayback } from "./player.js";
import { D, S, STATS, level, statKey, statKeyFor, store } from "./state.js";
import { stepNotes } from "./theory.js";
import { renderLeft, renderStepAll, update } from "./ui.js";
import { clamp } from "./util.js";

/* ---------- Quiz ---------- */
// got : notes déjà validées pour le pas en cours (mains ensemble) ; hit : leurs instants.

export const Q = { errors: 0, done: false, times: [], devs: [], rhythm: null, result: null, got: [], hit: [] };
export function resetQuiz() { cancelVoices(); Object.assign(Q, { errors: 0, done: false, times: [], devs: [], rhythm: null, result: null, got: [], hit: [] }); }
export function startRhythm() {
  const c = ensureAudio(); if (!c) return;
  stopPlayback(); resetQuiz(); S.step = -1;
  const beat = 60 / S.bpm, t0 = c.currentTime + 0.1 + 4 * beat;
  for (let k = 0; k < 4; k++) click(t0 - (4 - k) * beat, k === 0);
  if (S.metro) for (let k = 0; k <= D.last; k++) click(t0 + k * beat, k % 4 === 0);
  Q.rhythm = { t0, beat, tol: clamp(0.15 * beat, 0.05, 0.1) };
  startFrames(); renderStepAll();
}
export function finishQuiz() {
  Q.done = true; cancelVoices();
  const r = { errors: Q.errors, time: Q.times.length > 1 ? Q.times[Q.times.length - 1] - Q.times[0] : 0 };
  const iv = Q.times.slice(1).map((t, k) => t - Q.times[k]);
  if (iv.length > 1) {
    const m = iv.reduce((a, b) => a + b, 0) / iv.length, sd = Math.sqrt(iv.reduce((a, b) => a + (b - m) ** 2, 0) / iv.length);
    r.reg = Math.round(clamp(1 - sd / m, 0, 1) * 100); r.bpm = Math.round(60 / m);
  }
  if (Q.rhythm && Q.devs.length) {
    const d = Q.devs;
    r.acc = Math.round((100 * d.filter((x) => Math.abs(x) <= Q.rhythm.tol).length) / d.length);
    r.meanAbs = Math.round((1000 * d.reduce((a, b) => a + Math.abs(b), 0)) / d.length);
    r.bias = Math.round((1000 * d.reduce((a, b) => a + b, 0)) / d.length);
    r.tol = Math.round(Q.rhythm.tol * 1000);
  }
  Q.result = r;
  const k = statKey(), rec = STATS[k] || { n: 0 };
  rec.n++; rec.lastErr = r.errors; rec.bestErr = Math.min(rec.bestErr ?? Infinity, r.errors);
  if (r.time) rec.bestTime = Math.min(rec.bestTime ?? Infinity, r.time);
  if (r.acc != null) { rec.lastAcc = r.acc; rec.bestAcc = Math.max(rec.bestAcc ?? 0, r.acc); }
  STATS[k] = rec; store.set("gammes-stats-v1", STATS);
  renderLeft();
}
/* src : "click" (souris/tactile : note exacte), "pc" (clavier d'ordinateur : seul le nom de note compte,
   une frappe valide les deux mains), "midi" (note exacte, sinon même nom de note dans une autre octave). */
export function press(midi, src, ts) {
  if (src !== "midi") ensureAudio();
  const echo = S.sound && (src !== "midi" || S.midiEcho);
  if (S.mode !== "quiz") { if (echo) tone(midi, 1.3, 0.8); flash(midi); return; }
  if (Q.done) return;
  const tgt = D.seq[S.step + 1];
  if (!tgt) return;
  const need = stepNotes(tgt), left = need.filter((m) => !Q.got.includes(m));
  const samePc = (m) => (((m - midi) % 12) + 12) % 12 === 0;
  let take = [];
  if (src === "pc") take = left.filter(samePc);
  else if (left.includes(midi)) take = [midi];
  else if (src === "midi") { const m = left.find(samePc); if (m != null) take = [m]; }
  if (take.length) {
    if (echo) tone(midi, 1.3, 0.8);
    Q.got.push(...take); Q.hit.push(evTime(ts));
    if (Q.got.length >= need.length) {
      const t = Q.hit.reduce((a, b) => a + b, 0) / Q.hit.length; // mains ensemble : instant moyen des deux frappes
      Q.got = []; Q.hit = [];
      const v = D.vseq[S.step + 1], pv = S.step >= 0 ? D.vseq[S.step] : null;
      if (S.sound && v && (!pv || pv.key !== v.key)) playChord(v, 2);
      Q.times.push(t);
      if (Q.rhythm) Q.devs.push(t - (Q.rhythm.t0 + (S.step + 1) * Q.rhythm.beat));
      S.step++;
      if (S.step === D.last) finishQuiz();
    }
  } else if (Q.got.some((m) => m === midi || (src !== "click" && samePc(m)))) {
    return; // note déjà validée pour ce pas, rejouée : ni progrès ni erreur
  } else {
    Q.errors++;
    if (echo) tone(midi, 0.7, 0.45);
    shake(midi);
  }
  renderStepAll();
}
export function randomTonic() {
  const w = Array.from({ length: 12 }, (_, pc) => (pc === S.tonic ? 0 : [4, 3, 2, 1][level(STATS[statKeyFor(pc)])]));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let pc = 0; pc < 12; pc++) { r -= w[pc]; if (r < 0) return update({ tonic: pc }); }
}

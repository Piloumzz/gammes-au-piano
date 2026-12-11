// Quiz : validation des notes jouées, essai en rythme, résultats et progression.
import { rhythmStats, tempoStats, touchStats } from "./analysis.js";
import { cancelVoices, click, ensureAudio, evTime, playChord, tone } from "./audio.js";
import { flash, shake } from "./keyboard.js";
import { startFrames, stopPlayback } from "./player.js";
import { showLive, showMiss } from "./stage.js";
import { D, S, STATS, level, saveStats, statKey, statKeyFor } from "./state.js";
import { stepNotes } from "./theory.js";
import { renderLeft, renderQuizBar, renderStepAll, update } from "./ui.js";
import { clamp } from "./util.js";

/* ---------- Quiz ---------- */
// got : notes déjà validées pour le pas en cours (mains ensemble) ; hit : leurs instants.
// strokes : chaque note validée, avec vélocité et relâchement en MIDI (analyse de la frappe et du legato).
const fresh = () => ({ errors: 0, done: false, doneAt: 0, times: [], devs: [], rhythm: null, result: null, got: [], hit: [], strokes: [] });
export const Q = fresh();
export function resetQuiz() { cancelVoices(); Object.assign(Q, fresh()); showLive(null); }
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
  Q.done = true; Q.doneAt = performance.now(); cancelVoices();
  const r = { errors: Q.errors, time: Q.times.length > 1 ? Q.times[Q.times.length - 1] - Q.times[0] : 0,
    ...tempoStats(Q.times), ...(Q.rhythm && rhythmStats(Q.devs, Q.rhythm.tol)), touch: touchStats(Q.strokes) };
  // essai propre en rythme (0 erreur, ≥ 90 % des notes dans la tolérance) : on propose de monter le tempo
  r.clean = !!Q.rhythm && r.errors === 0 && r.acc >= 90;
  r.bpmPlayed = S.bpm;
  Q.result = r;
  const k = statKey(), rec = STATS[k] || { n: 0 };
  rec.n++; rec.lastErr = r.errors; rec.bestErr = Math.min(rec.bestErr ?? Infinity, r.errors);
  if (r.time) rec.bestTime = Math.min(rec.bestTime ?? Infinity, r.time);
  if (r.acc != null) { rec.lastAcc = r.acc; rec.bestAcc = Math.max(rec.bestAcc ?? 0, r.acc); }
  if (r.clean) rec.bestBpm = Math.max(rec.bestBpm ?? 0, S.bpm);
  STATS[k] = rec; saveStats();
  renderLeft();
}
/* src : "click" (souris/tactile : note exacte), "pc" (clavier d'ordinateur : seul le nom de note compte,
   une frappe valide les deux mains), "midi" (note exacte, sinon même nom de note dans une autre octave). */
export function press(midi, src, ts, vel) {
  if (src !== "midi") ensureAudio();
  const echo = S.sound && (src !== "midi" || S.midiEcho);
  const amp = vel != null ? 0.3 + 0.7 * (vel / 127) : 0.8; // en MIDI, l'écho suit la vélocité
  if (S.mode !== "quiz") { if (echo) tone(midi, 1.3, amp); flash(midi); return; }
  if (Q.done) {
    // Mains libres : rejouer la note de départ (même nom au clavier MIDI ou d'ordinateur) relance un essai.
    // Une seconde de garde après la fin : la dernière note d'un aller-retour est justement la tonique.
    const first = stepNotes(D.seq[0]);
    const again = first.includes(midi) || (src !== "click" && first.some((m) => (((m - midi) % 12) + 12) % 12 === 0));
    if (!again || performance.now() - Q.doneAt < 1000) return;
    resetQuiz(); S.step = -1;
  }
  const tgt = D.seq[S.step + 1];
  if (!tgt) return;
  const need = stepNotes(tgt), left = need.filter((m) => !Q.got.includes(m));
  const samePc = (m) => (((m - midi) % 12) + 12) % 12 === 0;
  let take = [];
  if (src === "pc") take = left.filter(samePc);
  else if (left.includes(midi)) take = [midi];
  else if (src === "midi") { const m = left.find(samePc); if (m != null) take = [m]; }
  if (take.length) {
    if (echo) tone(midi, 1.3, amp);
    const t1 = evTime(ts);
    Q.got.push(...take); Q.hit.push(t1);
    for (const m of take) Q.strokes.push({ step: S.step + 1, hand: tgt.lh && m === tgt.lh.midi && m !== tgt.midi ? "l" : "r",
      played: midi, on: t1, off: null, vel: src === "midi" && vel != null ? vel : null });
    if (Q.got.length >= need.length) {
      const t = Q.hit.reduce((a, b) => a + b, 0) / Q.hit.length; // mains ensemble : instant moyen des deux frappes
      Q.got = []; Q.hit = [];
      const v = D.vseq[S.step + 1], pv = S.step >= 0 ? D.vseq[S.step] : null;
      if (S.sound && v && (!pv || pv.key !== v.key)) playChord(v, 2);
      Q.times.push(t);
      // écart au temps, diminué de la latence calibrée (entrée et réaction propres à l'appareil et au joueur)
      if (Q.rhythm) {
        const dev = t - (Q.rhythm.t0 + (S.step + 1) * Q.rhythm.beat) - S.latency / 1000;
        Q.devs.push(dev); showLive(dev, Q.rhythm.tol);
      }
      S.step++;
      if (S.step === D.last) finishQuiz();
    }
  } else if (Q.got.some((m) => m === midi || (src !== "click" && samePc(m)))) {
    return; // note déjà validée pour ce pas, rejouée : ni progrès ni erreur
  } else {
    Q.errors++;
    if (echo) tone(midi, 0.7, 0.45);
    shake(midi); showMiss();
  }
  renderStepAll();
}
// Relâchement d'une touche MIDI : complète la frappe correspondante (legato), même après la fin de l'essai.
export function release(midi, ts) {
  if (S.mode !== "quiz") return;
  for (let k = Q.strokes.length - 1; k >= 0; k--) {
    const s = Q.strokes[k];
    if (s.played === midi && s.off == null) { s.off = evTime(ts); break; }
  }
  if (Q.done && Q.result) { Q.result.touch = touchStats(Q.strokes); renderQuizBar(); }
}
export function randomTonic() {
  const w = Array.from({ length: 12 }, (_, pc) => (pc === S.tonic ? 0 : [4, 3, 2, 1][level(STATS[statKeyFor(pc)])]));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let pc = 0; pc < 12; pc++) { r -= w[pc]; if (r < 0) return update({ tonic: pc }); }
}

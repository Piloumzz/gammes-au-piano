// Lecture : ordonnanceur à anticipation et animation du décompte.
import { AC, cancelVoices, click, ensureAudio, playChord, tone } from "./audio.js";
import { $ } from "./dom.js";
import { Q } from "./quiz.js";
import { D, S } from "./state.js";
import { renderControls, renderStepAll } from "./ui.js";

/* Lecture : ordonnanceur à anticipation (lookahead 100 ms, relancé toutes les 25 ms).
   Le son est calé sur AudioContext.currentTime ; l'affichage suit via requestAnimationFrame. */

export const PB = { timer: 0, nextI: 0, nextT: 0, vis: [], endT: null, lastKey: null, beatN: 0, countEnd: 0, countBeat: 0 };
export function play() {
  const c = ensureAudio(); if (!c) return;
  if (S.step >= D.last) S.step = -1;
  const beat = 60 / S.bpm;
  let t = c.currentTime + 0.08;
  PB.countEnd = 0;
  if (S.countin && S.step < 0) { for (let k = 0; k < 4; k++) click(t + k * beat, k === 0); t += 4 * beat; PB.countEnd = t; PB.countBeat = beat; }
  Object.assign(PB, { nextI: S.step + 1, nextT: t, vis: [], endT: null, beatN: 0,
    lastKey: S.step >= 0 && D.vseq[S.step] ? D.vseq[S.step].key : null });
  S.playing = true;
  clearInterval(PB.timer); PB.timer = setInterval(tick, 25); tick();
  startFrames(); renderControls(); renderStepAll();
}
export function tick() {
  if (!S.playing || PB.endT !== null || !AC) return;
  const beat = 60 / S.bpm;
  while (PB.nextT < AC.currentTime + 0.1) {
    const i = PB.nextI, n = D.seq[i], t = PB.nextT, v = D.vseq[i];
    if (S.sound) {
      tone(n.midi, Math.min(1.8, beat * 1.5), 0.8, t);
      if (n.lh && n.lh.midi !== n.midi) tone(n.lh.midi, Math.min(1.8, beat * 1.5), 0.7, t);
      if (v && v.key !== PB.lastKey) playChord(v, Math.min(3, beat * 2.2), t);
    }
    PB.lastKey = v ? v.key : null;
    if (S.metro) click(t, PB.beatN % 4 === 0);
    PB.beatN++;
    PB.vis.push({ i, t });
    PB.nextT += beat;
    if (i >= D.last) {
      if (S.loop) PB.nextI = D.loopStart;
      else { PB.endT = t + beat; clearInterval(PB.timer); PB.timer = 0; break; }
    } else PB.nextI = i + 1;
  }
}
export function stopPlayback() { clearInterval(PB.timer); PB.timer = 0; PB.vis = []; PB.countEnd = 0; cancelVoices(); S.playing = false; }
export function pause() { stopPlayback(); renderControls(); renderStepAll(); }
export let framesOn = false;
export function startFrames() { if (!framesOn) { framesOn = true; requestAnimationFrame(frame); } }
export function frame() {
  let changed = false;
  if (S.playing && AC) {
    while (PB.vis.length && PB.vis[0].t <= AC.currentTime + 0.004) { S.step = PB.vis.shift().i; changed = true; }
    if (PB.endT !== null && !PB.vis.length && AC.currentTime >= PB.endT) { S.playing = false; changed = true; }
  }
  if (changed) renderStepAll();
  const counting = updateCountIn();
  if (S.playing || counting) requestAnimationFrame(frame); else framesOn = false;
}
export function updateCountIn() {
  const box = $("#countIn"); let n = 0;
  if (AC) {
    const t = AC.currentTime;
    if (S.mode === "listen" && S.playing && PB.countEnd && t < PB.countEnd) n = Math.ceil((PB.countEnd - t) / PB.countBeat - 1e-6);
    if (S.mode === "quiz" && Q.rhythm && !Q.done && t < Q.rhythm.t0) n = Math.ceil((Q.rhythm.t0 - t) / Q.rhythm.beat - 1e-6);
  }
  box.textContent = n > 0 ? String(n) : "";
  return n > 0;
}

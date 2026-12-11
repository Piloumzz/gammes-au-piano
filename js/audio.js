// Audio : contexte Web Audio, synthèse, clic de métronome, conversion des instants d'événement.
/* ---------- Audio (Web Audio, programmé sur l'horloge audio) ---------- */
export let AC = null, MASTER = null;
export const VOICES = [];
/* Trois bus de volume réglables séparément : notes (lecture et écho), accompagnement, métronome.
   Volume 0-100, courbe quadratique (perçue à peu près linéaire), 80 = niveau d'origine. */
export const BUS = { piano: null, acc: null, metro: null };
const VOL = { piano: 80, acc: 80, metro: 80 };
const gainOf = (v) => Math.pow(v / 80, 2);
export function setVolumes(v) {
  Object.assign(VOL, v);
  if (!AC) return;
  for (const k in BUS) if (BUS[k]) BUS[k].gain.setTargetAtTime(gainOf(VOL[k]), AC.currentTime, 0.02);
}
export function ensureAudio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const comp = AC.createDynamicsCompressor();
      MASTER = AC.createGain(); MASTER.gain.value = 0.8; MASTER.connect(comp); comp.connect(AC.destination);
      for (const k in BUS) { BUS[k] = AC.createGain(); BUS[k].gain.value = gainOf(VOL[k]); BUS[k].connect(MASTER); }
    }
    if (AC.state === "suspended") AC.resume();
    loadSamples();
  } catch { return null; }
  return AC;
}
/* Instant « entendu » d'un événement, sur l'horloge audio.
   ts = event.timeStamp (horloge de performance.now, posé par le navigateur à la réception de l'événement) :
   la gigue du thread principal entre la frappe et l'exécution du handler n'entre plus dans la mesure.
   getOutputTimestamp relie les deux horloges au niveau du haut-parleur : la latence de sortie est donc déjà comptée. */
export function evTime(ts) {
  const pn = performance.now(), ev = Number.isFinite(ts) && ts > 0 ? ts : pn;
  if (!AC) return ev / 1000;
  try {
    const o = AC.getOutputTimestamp?.();
    if (o && o.performanceTime > 0) return o.contextTime + (ev - o.performanceTime) / 1000;
  } catch {}
  return AC.currentTime - (pn - ev) / 1000 - (AC.outputLatency || AC.baseLatency || 0);
}
export function prune() { const n = AC ? AC.currentTime : 0; for (let k = VOICES.length - 1; k >= 0; k--) if (VOICES[k].end < n) VOICES.splice(k, 1); }
export function cancelVoices() {
  if (!AC) return;
  const n = AC.currentTime;
  for (let k = VOICES.length - 1; k >= 0; k--) {
    const v = VOICES[k];
    if (v.start > n + 0.005) { for (const o of v.nodes) { try { o.stop(); } catch {} try { o.disconnect(); } catch {} } VOICES.splice(k, 1); }
  }
}
/* ---------- Échantillons (Salamander Grand Piano V3, CC BY 3.0, voir samples/LICENSE.md) ----------
   Un fichier tous les 3 demi-tons (21 = La0 … 108 = Do8) : chaque note est au plus à ±1 demi-ton d'un échantillon,
   transposée par playbackRate (±6 % de durée, inaudible sur un son percussif).
   Chargement paresseux après le premier geste (le contexte audio n'existe pas avant) ; tant qu'un échantillon
   manque, la note passe par le synthé : l'appli reste jouable hors ligne même si le cache n'a pas encore tout. */
export const SAMPLE_NOTES = Array.from({ length: 30 }, (_, k) => 21 + 3 * k);
const SAMPLES = new Map();   // midi -> { buf, offset, norm }
let loadStarted = false;
export const sampleCount = () => SAMPLES.size;
export function nearestSample(midi) { return Math.min(108, Math.max(21, 21 + 3 * Math.round((midi - 21) / 3))); }
async function loadSample(m) {
  const r = await fetch(`samples/${m}.mp3`);
  if (!r.ok) throw new Error(`samples/${m}.mp3 : ${r.status}`);
  const buf = await AC.decodeAudioData(await r.arrayBuffer());
  const x = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > peak) peak = v; }
  // Démarre sur l'attaque (silence résiduel : 0 à 6 ms sous Chromium, plus si le décodeur ne retire pas le délai de l'encodeur MP3).
  const lim = Math.min(x.length, Math.round(0.1 * buf.sampleRate)), th = 0.02 * peak;
  let i = 0; while (i < lim && Math.abs(x[i]) < th) i++;
  const offset = Math.max(0, i / buf.sampleRate - 0.002);
  SAMPLES.set(m, { buf, offset, norm: peak > 0 ? 0.55 / peak : 1 });
}
export function loadSamples() {
  if (loadStarted || !AC || typeof fetch !== "function") return;
  loadStarted = true;
  // Du médium vers les extrêmes : les exercices commencent autour du Do central.
  const queue = [...SAMPLE_NOTES].sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62));
  const worker = async () => { while (queue.length) { const m = queue.shift(); try { await loadSample(m); } catch { /* repli synthé */ } } };
  for (let k = 0; k < 4; k++) worker();
}
function sampled(midi, dur, vel, a, out) {
  const s = SAMPLES.get(nearestSample(midi));
  if (!s) return false;
  const rate = Math.pow(2, (midi - nearestSample(midi)) / 12);
  const src = AC.createBufferSource(), g = AC.createGain(), lp = AC.createBiquadFilter();
  src.buffer = s.buf; src.playbackRate.value = rate;
  // Une seule couche de vélocité : on simule le jeu doux par le niveau et par un filtre (un piano frappé doucement est plus sourd).
  const v = Math.min(1, Math.max(0.05, vel));
  lp.type = "lowpass"; lp.frequency.value = 1200 + 14000 * v * v; lp.Q.value = 0.3;
  const level = s.norm * Math.pow(v, 1.3), rel = a + Math.max(dur, 0.25);
  const end = Math.min(rel + 0.6, a + (s.buf.duration - s.offset) / rate);
  g.gain.setValueAtTime(level, a);
  g.gain.setValueAtTime(level, rel); g.gain.setTargetAtTime(1e-4, rel, 0.09);   // étouffoir
  src.connect(lp); lp.connect(g); g.connect(out);
  src.start(a, s.offset); src.stop(end);
  VOICES.push({ start: a, end, nodes: [src] });
  if (VOICES.length > 300) prune();
  return true;
}
export const PARTIALS = [[1, 1, 1], [1.002, 0.35, 0.9], [2, 0.42, 0.7], [3, 0.22, 0.5], [4, 0.12, 0.38], [5, 0.07, 0.3], [6, 0.04, 0.24]];
export function tone(midi, dur = 1.2, vel = 0.8, when, bus = "piano") {
  if (!AC || !MASTER) return;
  const a = Math.max(when ?? AC.currentTime, AC.currentTime), out = BUS[bus] || MASTER;
  if (sampled(midi, dur, vel, a, out)) return;
  const f0 = 440 * Math.pow(2, (midi - 69) / 12), len = Math.max(dur, 0.5) + 0.7, peak = 0.24 * vel;
  const g = AC.createGain(), lp = AC.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = Math.min(9000, 8 * f0); lp.Q.value = 0.4;
  g.connect(lp); lp.connect(out);
  g.gain.setValueAtTime(1e-4, a); g.gain.linearRampToValueAtTime(peak, a + 0.006);
  g.gain.exponentialRampToValueAtTime(0.4 * peak, a + 0.3); g.gain.exponentialRampToValueAtTime(1e-4, a + len);
  const nodes = [];
  for (const [mul, amp, dec] of PARTIALS) {
    const f = f0 * mul * (1 + 3e-4 * mul * mul);
    if (f > 12000) continue;
    const o = AC.createOscillator(), og = AC.createGain();
    o.type = "sine"; o.frequency.value = f;
    og.gain.setValueAtTime(amp, a); og.gain.exponentialRampToValueAtTime(1e-4, a + len * dec);
    o.connect(og); og.connect(g); o.start(a); o.stop(a + len + 0.05); nodes.push(o);
  }
  VOICES.push({ start: a, end: a + len + 0.05, nodes });
  if (VOICES.length > 300) prune();
}
export function playChord(v, dur, when) { const t0 = when ?? (AC ? AC.currentTime : 0); v.tones.forEach((t, k) => tone(t.midi, dur, 0.5, t0 + 0.018 * k, "acc")); }
export function click(when, accent) {
  if (!AC || !MASTER) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = "triangle"; o.frequency.value = accent ? 1760 : 1245;
  g.gain.setValueAtTime(1e-4, when); g.gain.linearRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
  g.gain.exponentialRampToValueAtTime(1e-4, when + 0.045);
  o.connect(g); g.connect(BUS.metro || MASTER); o.start(when); o.stop(when + 0.06);
  VOICES.push({ start: when, end: when + 0.06, nodes: [o] });
}

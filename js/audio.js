// Audio : contexte Web Audio, synthèse, clic de métronome, conversion des instants d'événement.
/* ---------- Audio (Web Audio, programmé sur l'horloge audio) ---------- */
export let AC = null, MASTER = null;
export const VOICES = [];
export function ensureAudio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const comp = AC.createDynamicsCompressor();
      MASTER = AC.createGain(); MASTER.gain.value = 0.8; MASTER.connect(comp); comp.connect(AC.destination);
    }
    if (AC.state === "suspended") AC.resume();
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
export const PARTIALS = [[1, 1, 1], [1.002, 0.35, 0.9], [2, 0.42, 0.7], [3, 0.22, 0.5], [4, 0.12, 0.38], [5, 0.07, 0.3], [6, 0.04, 0.24]];
export function tone(midi, dur = 1.2, vel = 0.8, when) {
  if (!AC || !MASTER) return;
  const a = Math.max(when ?? AC.currentTime, AC.currentTime);
  const f0 = 440 * Math.pow(2, (midi - 69) / 12), len = Math.max(dur, 0.5) + 0.7, peak = 0.24 * vel;
  const g = AC.createGain(), lp = AC.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = Math.min(9000, 8 * f0); lp.Q.value = 0.4;
  g.connect(lp); lp.connect(MASTER);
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
export function playChord(v, dur, when) { const t0 = when ?? (AC ? AC.currentTime : 0); v.tones.forEach((t, k) => tone(t.midi, dur, 0.5, t0 + 0.018 * k)); }
export function click(when, accent) {
  if (!AC || !MASTER) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = "triangle"; o.frequency.value = accent ? 1760 : 1245;
  g.gain.setValueAtTime(1e-4, when); g.gain.linearRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
  g.gain.exponentialRampToValueAtTime(1e-4, when + 0.045);
  o.connect(g); g.connect(MASTER); o.start(when); o.stop(when + 0.06);
  VOICES.push({ start: when, end: when + 0.06, nodes: [o] });
}

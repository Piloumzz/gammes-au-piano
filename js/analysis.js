// Analyse des essais : fonctions pures, testées sous Node. Instants en secondes ; résultats arrondis (ms, %).
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const stdev = (a, m = mean(a)) => Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
export function median(a) {
  const s = [...a].sort((x, y) => x - y), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

// Régularité des intervalles entre pas (essai libre, sans métronome) et tempo implicite.
export function tempoStats(times) {
  const iv = times.slice(1).map((t, k) => t - times[k]);
  if (iv.length < 2) return null;
  const m = mean(iv);
  return { reg: Math.round(Math.max(0, Math.min(1, 1 - stdev(iv, m) / m)) * 100), bpm: Math.round(60 / m) };
}

// Écarts au temps (essai en rythme) : part des notes dans la tolérance, écart absolu moyen, biais (+ : en retard).
export function rhythmStats(devs, tol) {
  if (!devs.length) return null;
  return {
    acc: Math.round((100 * devs.filter((x) => Math.abs(x) <= tol).length) / devs.length),
    meanAbs: Math.round(1000 * mean(devs.map(Math.abs))),
    bias: Math.round(1000 * mean(devs)),
    tol: Math.round(tol * 1000),
  };
}

/* Frappe (MIDI uniquement : vélocité et relâchement des touches).
   strokes : [{ step, hand: "r" | "l", on, off, vel }] ; off = null tant que la touche n'est pas relâchée.
   Legato : entre deux pas consécutifs d'une même main, blanc = attaque suivante − relâchement précédent.
   Un blanc ≤ 10 ms compte comme lié ; un blanc négatif est un chevauchement (normal en legato, gênant au-delà). */
export const LEGATO_TOL = 0.01;
export function touchStats(strokes) {
  const v = strokes.filter((s) => s.vel != null);
  if (v.length < 4) return null;
  const vels = v.map((s) => s.vel), m = mean(vels);
  const out = { n: v.length, vel: Math.round(m), velSd: Math.round(stdev(vels, m)) };
  const gaps = [];
  for (const hand of ["r", "l"]) {
    const hs = v.filter((s) => s.hand === hand).sort((a, b) => a.step - b.step);
    for (let k = 1; k < hs.length; k++) {
      const a = hs[k - 1], b = hs[k];
      if (b.step === a.step + 1 && a.off != null) gaps.push(b.on - a.off);
    }
  }
  if (gaps.length >= 3) {
    out.legato = Math.round((100 * gaps.filter((g) => g <= LEGATO_TOL).length) / gaps.length);
    out.gap = Math.round(1000 * median(gaps));
    out.transitions = gaps.length;
  }
  return out;
}

// Calibration : médiane des écarts frappe − clic (robuste aux frappes ratées) et dispersion (écart absolu médian).
export function calibration(devs, min = 5) {
  if (devs.length < min) return null;
  const m = median(devs);
  return { ms: Math.round(1000 * m), n: devs.length, spread: Math.round(1000 * median(devs.map((d) => Math.abs(d - m)))) };
}

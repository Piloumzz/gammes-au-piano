/* Théorie musicale : module pur (aucun accès au DOM ni à l'état global), testé directement sous Node.
   Notes : nombres MIDI (60 = Do central) ; orthographe : { L: lettre 0..6 (C..B), a: altération }. */
export const LET = ["C", "D", "E", "F", "G", "A", "B"];
export const NAT = [0, 2, 4, 5, 7, 9, 11];
export const FR = { C: "Do", D: "Ré", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
export const COL = ["#FF9F0A", "#FF6B4A", "#FF375F", "#BF5AF2", "#0A84FF", "#40C8E0", "#30D158", "#98A2B3"];
export const FUNC_COL = { T: "#5E5CE6", S: "#34C759", D: "#FF453A" };
export const FUNC_INK = { T: "#fff", S: "#111", D: "#111" }; // texte posé sur FUNC_COL : contraste ≥ 4,5:1
export const FUNC_NAME = { T: "Tonique", S: "Sous-dominante", D: "Dominante" };
export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
export const wrap = (x) => ((((x % 12) + 18) % 12) + 12) % 12 - 6; // -> -6..5
export const accStr = (a) => (a === 0 ? "" : a === 2 ? "𝄪" : a === -2 ? "𝄫" : a > 0 ? "♯".repeat(a) : "♭".repeat(-a));
// Nom d'une note orthographiée (sp = { L: lettre 0..6, a: altération -2..2 }).
export const noteName = (sp, nota) => (nota === "fr" ? FR[LET[sp.L]] : LET[sp.L]) + accStr(sp.a);

export const DEG = (d, s, l, c = d - 1) => ({ d, s, l, c });
export const MAJ = [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 4, "3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 9, "6"), DEG(7, 11, "7")];
export const NMIN = [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 8, "♭6"), DEG(7, 10, "♭7")];

// par = [décalage de lettre, décalage en demi-tons] vers la tonique majeure « parente » (armure).
// noSig : gamme symétrique, sans armure propre (altérations écrites devant les notes).
export const SCALES = [
  { id: "major", name: "Majeure", group: "Fondamentales", up: MAJ, par: [0, 0], fing: "maj",
    desc: "La référence. Toutes les autres gammes se décrivent par rapport à elle." },
  { id: "nminor", name: "Mineure naturelle", group: "Fondamentales", up: NMIN, par: [2, 3], fing: "min",
    desc: "Mêmes notes que la majeure située une tierce mineure au-dessus (La mineur = Do majeur)." },
  { id: "hminor", name: "Mineure harmonique", group: "Fondamentales", par: [2, 3], fing: "min",
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 8, "♭6"), DEG(7, 11, "7")],
    desc: "Mineure avec 7e degré relevé : une sensible, et une seconde augmentée (T½) entre ♭6 et 7." },
  { id: "mminor", name: "Mineure mélodique", group: "Fondamentales", par: [2, 3], down: NMIN,
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 9, "6"), DEG(7, 11, "7")],
    desc: "Montée : 6e et 7e degrés relevés. Descente (version classique) : retour à la mineure naturelle." },
  { id: "dorian", name: "Dorien", group: "Modes", par: [6, 10],
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 9, "6"), DEG(7, 10, "♭7")],
    desc: "Mineur avec une 6te majeure. Le mode mineur du jazz et du funk." },
  { id: "phrygian", name: "Phrygien", group: "Modes", par: [5, 8],
    up: [DEG(1, 0, "1"), DEG(2, 1, "♭2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 8, "♭6"), DEG(7, 10, "♭7")],
    desc: "Mineur avec une 2de mineure : couleur sombre, très reconnaissable dès la première note." },
  { id: "lydian", name: "Lydien", group: "Modes", par: [4, 7],
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 4, "3"), DEG(4, 6, "♯4"), DEG(5, 7, "5"), DEG(6, 9, "6"), DEG(7, 11, "7")],
    desc: "Majeur avec une 4te augmentée : son flottant, très utilisé en musique de film." },
  { id: "mixolydian", name: "Mixolydien", group: "Modes", par: [3, 5],
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 4, "3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(6, 9, "6"), DEG(7, 10, "♭7")],
    desc: "Majeur avec une 7e mineure : la couleur de la dominante, du rock et du blues." },
  { id: "locrian", name: "Locrien", group: "Modes", par: [1, 1],
    up: [DEG(1, 0, "1"), DEG(2, 1, "♭2"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 6, "♭5"), DEG(6, 8, "♭6"), DEG(7, 10, "♭7")],
    desc: "Mineur avec ♭2 et ♭5 : la tonique porte un accord diminué. Instable comme centre tonal, mais c'est la couleur de l'accord ø7 en jazz." },
  { id: "pmaj", name: "Pentatonique majeure", group: "Pentatoniques", par: [0, 0],
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 4, "3"), DEG(5, 7, "5"), DEG(6, 9, "6")],
    desc: "5 notes (1 2 3 5 6), aucun demi-ton : difficile de sonner faux." },
  { id: "pmin", name: "Pentatonique mineure", group: "Pentatoniques", par: [2, 3],
    up: [DEG(1, 0, "1"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 7, "5"), DEG(7, 10, "♭7")],
    desc: "5 notes (1 ♭3 4 5 ♭7) : la base du rock et du blues." },
  { id: "blues", name: "Blues", group: "Pentatoniques", par: [2, 3],
    up: [DEG(1, 0, "1"), DEG(3, 3, "♭3"), DEG(4, 5, "4"), DEG(5, 6, "♭5", 7), DEG(5, 7, "5"), DEG(7, 10, "♭7")],
    desc: "Pentatonique mineure + ♭5, la « blue note » (en gris-bleu sur le clavier)." },
  { id: "chrom", name: "Chromatique", group: "Symétriques", par: [0, 0], noSig: true, noArp: true, fing: "chrom",
    up: [DEG(1, 0, "1"), DEG(1, 1, "♯1", 7), DEG(2, 2, "2"), DEG(2, 3, "♯2", 7), DEG(3, 4, "3"), DEG(4, 5, "4"), DEG(4, 6, "♯4", 7),
      DEG(5, 7, "5"), DEG(5, 8, "♯5", 7), DEG(6, 9, "6"), DEG(6, 10, "♯6", 7), DEG(7, 11, "7")],
    down: [DEG(1, 0, "1"), DEG(2, 1, "♭2", 7), DEG(2, 2, "2"), DEG(3, 3, "♭3", 7), DEG(3, 4, "3"), DEG(4, 5, "4"), DEG(5, 6, "♭5", 7),
      DEG(5, 7, "5"), DEG(6, 8, "♭6", 7), DEG(6, 9, "6"), DEG(7, 10, "♭7", 7), DEG(7, 11, "7")],
    desc: "Les 12 demi-tons. Écrite en dièses à la montée, en bémols à la descente (usage courant)." },
  { id: "whole", name: "Par tons", group: "Symétriques", par: [0, 0], noSig: true,
    up: [DEG(1, 0, "1"), DEG(2, 2, "2"), DEG(3, 4, "3"), DEG(4, 6, "♯4"), DEG(5, 8, "♯5"), DEG(6, 10, "♯6")],
    desc: "6 notes, uniquement des tons : ni sensible ni repère tonal. Il n'en existe que deux distinctes. La couleur de Debussy." },
];
export const SC = Object.fromEntries(SCALES.map((s) => [s.id, s]));
export const isMinor = (sc) => sc.up.some((x) => x.d === 3 && x.s === 3);
// Arpège : accord de tonique (1, 3, 5) tiré des degrés de la gamme. Blues : la quinte juste, pas la blue note.
export function arpDegs(sc) {
  if (sc.noArp) return null;
  const pick = (d, pref) => { const c = sc.up.filter((x) => x.d === d); return c.find((x) => x.s === pref) || c[0]; };
  const a = [pick(1, 0), pick(3, 4), pick(5, 7)];
  return a.every(Boolean) ? a : null;
}

export const spellDeg = (T, deg) => { const L = (T.L + deg.d - 1) % 7; return { L, a: wrap(T.pc + deg.s - NAT[L]) }; };
export function tonicOptions(pc) {
  const o = [];
  for (let L = 0; L < 7; L++) {
    const a = wrap(pc - NAT[L]);
    if (a === 0) return [{ L, a, pc }];
    if (Math.abs(a) === 1) o.push({ L, a, pc });
  }
  return o;
}
export function parentOf(T, sc) {
  const L = (T.L + sc.par[0]) % 7, pc = (T.pc + sc.par[1]) % 12;
  return { L, a: wrap(pc - NAT[L]), pc };
}
export const CONV_MAJ = { 1: -1, 3: -1, 6: 1, 8: -1, 10: -1 };
export const CONV_MIN = { 1: 1, 3: -1, 6: 1, 8: 1, 10: -1 };
// Choisit l'écriture de la tonique : forcée (♯/♭) ou celle qui minimise les altérations de l'armure.
export function chooseTonic(pc, sc, enh = "auto") {
  const opts = tonicOptions(pc);
  if (opts.length === 1) return opts[0];
  if (enh === "sharp") return opts.find((o) => o.a > 0);
  if (enh === "flat") return opts.find((o) => o.a < 0);
  const cost = (o) => MAJ.reduce((n, d) => n + Math.abs(spellDeg(parentOf(o, sc), d).a), 0);
  const [a, b] = opts, ca = cost(a), cb = cost(b);
  if (ca !== cb) return ca < cb ? a : b;
  const conv = (isMinor(sc) ? CONV_MIN : CONV_MAJ)[pc];
  return opts.find((o) => Math.sign(o.a) === conv) || a;
}
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6], FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];
export function signature(P, sc) {
  const sig = Array(7).fill(0);
  if (sc.noSig) return { sig, list: [], sharp: false };
  MAJ.forEach((d) => { const sp = spellDeg(P, d); sig[sp.L] = sp.a; });
  const sharp = sig.some((a) => a > 0);
  const list = (sharp ? SHARP_ORDER : FLAT_ORDER).filter((L) => sig[L] !== 0).map((L) => ({ L, a: sig[L] }));
  return { sig, list, sharp };
}

export const STEP_NAME = (n) => (n === 1 ? "½" : n === 2 ? "T" : n === 3 ? "T½" : n === 4 ? "2T" : String(n));
export const IV_NAME = { 1: "2m", 2: "2M", 3: "3m", 4: "3M", 5: "4", 6: "4+", 7: "5", 8: "6m", 9: "6M", 10: "7m", 11: "7M", 12: "8" };
export const formula = (sc) => { const t = [...sc.up.map((x) => x.s), 12]; return t.slice(1).map((v, k) => STEP_NAME(v - t[k])).join(" "); };

/* Doigtés (une octave, 8 notes, montée = descente). Majeures : 12 tonalités.
   Mineures (naturelle/harmonique) : uniquement les tonalités dont la convention est sûre.
   Chromatique : règle usuelle (3 sur les noires, 1 sur les blanches ; MD 2 sur Fa et Do, MG 2 sur Mi et Si). */
export const F_MAJ_R = { 0: [1,2,3,1,2,3,4,5], 1: [2,3,1,2,3,4,1,2], 2: [1,2,3,1,2,3,4,5], 3: [3,1,2,3,4,1,2,3], 4: [1,2,3,1,2,3,4,5], 5: [1,2,3,4,1,2,3,4],
  6: [2,3,4,1,2,3,1,2], 7: [1,2,3,1,2,3,4,5], 8: [3,4,1,2,3,1,2,3], 9: [1,2,3,1,2,3,4,5], 10: [4,1,2,3,1,2,3,4], 11: [1,2,3,1,2,3,4,5] };
export const F_MAJ_L = { 0: [5,4,3,2,1,3,2,1], 1: [3,2,1,4,3,2,1,3], 2: [5,4,3,2,1,3,2,1], 3: [3,2,1,4,3,2,1,3], 4: [5,4,3,2,1,3,2,1], 5: [5,4,3,2,1,3,2,1],
  6: [4,3,2,1,3,2,1,4], 7: [5,4,3,2,1,3,2,1], 8: [3,2,1,4,3,2,1,3], 9: [5,4,3,2,1,3,2,1], 10: [3,2,1,4,3,2,1,3], 11: [4,3,2,1,4,3,2,1] };
export const F_MIN_R = { 0: [1,2,3,1,2,3,4,5], 1: [3,4,1,2,3,1,2,3], 2: [1,2,3,1,2,3,4,5], 4: [1,2,3,1,2,3,4,5], 5: [1,2,3,4,1,2,3,4], 6: [3,4,1,2,3,1,2,3],
  7: [1,2,3,1,2,3,4,5], 8: [3,4,1,2,3,1,2,3], 9: [1,2,3,1,2,3,4,5], 11: [1,2,3,1,2,3,4,5] };
export const F_MIN_L = { 0: [5,4,3,2,1,3,2,1], 1: [3,2,1,4,3,2,1,3], 2: [5,4,3,2,1,3,2,1], 4: [5,4,3,2,1,3,2,1], 5: [5,4,3,2,1,3,2,1], 6: [4,3,2,1,3,2,1,4],
  7: [5,4,3,2,1,3,2,1], 9: [5,4,3,2,1,3,2,1], 11: [4,3,2,1,4,3,2,1] };
// run : la gamme montante jouée par cette main. Retourne une Map note MIDI -> doigt, ou null.
export function fingerMap(sc, pc, hand, run) {
  if (!sc.fing) return null;
  const m = new Map();
  if (sc.fing === "chrom") {
    run.forEach((n, j) => {
      const p = n.midi % 12; let f = isBlack(p) ? 3 : 1;
      if (f === 1 && hand === "right" && (p === 0 || p === 5) && j > 0) f = 2;
      if (f === 1 && hand === "left" && (p === 4 || p === 11) && j < run.length - 1) f = 2;
      m.set(n.midi, f);
    });
    return m;
  }
  const tab = sc.fing === "maj" ? (hand === "right" ? F_MAJ_R : F_MAJ_L) : (hand === "right" ? F_MIN_R : F_MIN_L);
  const fa = tab[pc];
  if (!fa) return null;
  run.forEach((n, j) => {
    const k = j % 7;
    m.set(n.midi, j === 0 ? fa[0] : j === run.length - 1 ? fa[7] : k === 0 ? (hand === "right" ? fa[0] : fa[7]) : fa[k]);
  });
  return m;
}

/* Accords diatoniques (racines orthographiées). Gammes symétriques : pas d'accords. */
export function buildChords(sc, T, sev, phase) {
  const blues = sc.id === "blues";
  if (!blues && sc.id !== "pmaj" && sc.id !== "pmin" && sc.up.length !== 7) return [];
  const base = blues ? null : sc.id === "pmaj" ? MAJ : sc.id === "pmin" ? NMIN : phase === "down" ? sc.down || sc.up : sc.up;
  const mk = (idx, d, s, root, i3, i5, i7) => {
    const q = i3 === 4 && i5 === 7 ? "maj" : i3 === 3 && i5 === 7 ? "min" : i3 === 3 && i5 === 6 ? "dim" : "aug";
    let sym, nsuf;
    if (i7 == null) { sym = { maj: "", min: "m", dim: "°", aug: "+" }[q]; nsuf = q === "dim" ? "°" : q === "aug" ? "+" : ""; }
    else if (q === "maj") [sym, nsuf] = i7 === 11 ? ["maj7", "maj7"] : ["7", "7"];
    else if (q === "min") [sym, nsuf] = i7 === 11 ? ["m(maj7)", "(maj7)"] : ["m7", "7"];
    else if (q === "dim") [sym, nsuf] = i7 === 9 ? ["°7", "°7"] : ["ø7", "ø7"];
    else [sym, nsuf] = i7 === 11 ? ["+maj7", "+maj7"] : ["+7", "+7"];
    const r = ROMAN[d - 1];
    const ivs = i7 == null ? [0, i3, i5] : [0, i3, i5, i7];
    const rootPc = (T.pc + s) % 12;
    return {
      id: `${phase}-${idx}-${i7 == null ? "t" : "s"}`, key: `${rootPc}${sym}`, idx, d, s, root, sym, rootPc, ivs,
      roles: ["R", "3", "5", "7"].slice(0, ivs.length),
      numeral: (q === "min" || q === "dim" ? r.toLowerCase() : r) + nsuf,
      func: d === 1 || d === 3 || d === 6 ? "T" : d === 2 || d === 4 ? "S" : "D",
      pcs: [rootPc, (rootPc + i3) % 12, (rootPc + i5) % 12],
    };
  };
  if (!base) return [[1, 0], [4, 5], [5, 7]].map(([d, s], k) => mk(k, d, s, spellDeg(T, DEG(d, s, "")), 4, 7, 10));
  const ss = base.map((x) => x.s);
  return base.map((x, k) => { const r = (e) => (ss[(k + e) % 7] - ss[k] + 12) % 12; return mk(k, x.d, x.s, spellDeg(T, x), r(2), r(4), sev ? r(6) : null); });
}
export function pickChord(note, set, blues, acc, freeIdx = 0) {
  if (acc === "off" || !set.length) return null;
  if (acc === "free") return set[Math.min(freeIdx, set.length - 1)];
  if (acc === "degree") {
    const k = blues ? { 1: 0, 4: 1, 5: 2 }[note.d] : note.d - 1;
    if (k !== undefined && set[k]) return set[k];
  }
  const pc = note.midi % 12;
  for (const k of blues ? [0, 2, 1] : [0, 4, 3]) if (set[k] && set[k].pcs.includes(pc)) return set[k];
  return set[0];
}
/* Voicing : position serrée, dans une zone collée à la gamme (sous elle si la gamme est à la MD,
   au-dessus si elle est à la MG), renversement le plus proche de l'accord précédent. */
export function candidates(ch, zone) {
  const n = ch.ivs.length, out = [];
  for (let k = 0; k < n; k++) {
    const rot = [];
    for (let j = 0; j < n; j++) rot.push({ pc: (ch.rootPc + ch.ivs[(k + j) % n]) % 12, role: ch.roles[(k + j) % n] });
    for (let m0 = zone.lo; m0 <= zone.hi; m0++) {
      if (m0 % 12 !== rot[0].pc) continue;
      const ms = [m0];
      for (let j = 1; j < n; j++) { const p = ms[j - 1]; ms.push(p + ((rot[j].pc - (p % 12) + 12) % 12 || 12)); }
      if (ms[n - 1] <= zone.hi) out.push({ inv: k, tones: ms.map((m, j) => ({ midi: m, role: rot[j].role })) });
    }
  }
  return out;
}
export function voice(ch, prev, zone, below) {
  let best = null, bc = Infinity;
  for (const v of candidates(ch, zone)) {
    const a = v.tones.map((t) => t.midi);
    let cost;
    if (prev) {
      const b = prev.tones.map((t) => t.midi);
      cost = v.inv * 0.01;
      for (let j = 0; j < Math.min(a.length, b.length); j++) cost += Math.abs(a[j] - b[j]);
      cost += 0.05 * (below ? zone.hi - a[a.length - 1] : a[0] - zone.lo); // évite la dérive loin de la gamme
    } else cost = v.inv * 100 + (below ? zone.hi - a[a.length - 1] : a[0] - zone.lo);
    if (cost < bc) { bc = cost; best = v; }
  }
  if (!best) return null;
  return { ...best, key: ch.key, ch, sig: ch.key + ":" + best.tones.map((t) => t.midi).join(",") };
}
/* Séquence : chaque pas porte la note de la main principale ; mains ensemble, il porte aussi `lh`.
   Parallèle : MG une octave sous la MD. Contraire : départ à l'unisson, les mains s'écartent puis reviennent. */
export const notesOf = (n) => (n.lh ? [n, n.lh] : [n]);
export const stepNotes = (n) => (n.lh && n.lh.midi !== n.midi ? [n.midi, n.lh.midi] : [n.midi]);
/* Construit l'exercice complet à partir des réglages o = { tonic, scale, oct, dir, hand, motion, ex, sev, acc, freeIdx, enh }. */
export function buildExercise(o) {
  const sc = SC[o.scale];
  const arp = o.ex === "arp" ? arpDegs(sc) : null;
  const T = chooseTonic(o.tonic, sc, o.enh), t = o.tonic;
  const UP = arp || sc.up, DOWN = arp || sc.down || sc.up;
  const both = o.hand === "both", contrary = both && o.motion === "contrary";
  const mainHand = o.hand === "left" ? "left" : "right";
  const c0 = 60 + t - (t >= 7 ? 12 : 0); // unisson du mouvement contraire, autour du Do central
  const rBase = o.hand === "left" ? (o.oct === 1 ? 48 : 36) + t : contrary ? c0 : 60 + t;
  const lBase = !both ? null : contrary ? c0 - 12 * o.oct : rBase - 12;
  const runFrom = (base, degs, phase) => {
    const out = [];
    for (let k = 0; k < o.oct; k++) for (const d of degs) out.push({ midi: base + 12 * k + d.s, sp: spellDeg(T, d), label: d.l, c: d.c, d: d.d, phase });
    out.push({ midi: base + 12 * o.oct, sp: { L: T.L, a: T.a }, label: "1", c: 0, d: 1, phase });
    return out;
  };
  // doigtés : pas d'arpège (trop dépendant de la tonalité et des méthodes)
  const fR = arp ? null : fingerMap(sc, t, mainHand, runFrom(rBase, sc.up, "up"));
  const fL = both && !arp ? fingerMap(sc, t, "left", runFrom(lBase, sc.up, "up")) : null;
  const withF = (fm) => (n) => ({ ...n, f: fm ? fm.get(n.midi) ?? null : null });
  const rUp = runFrom(rBase, UP, "up").map(withF(fR)), rDown = runFrom(rBase, DOWN, "down").reverse().map(withF(fR));
  let lA = null, lB = null; // MG appariée à la montée / à la descente de la MD
  if (both) {
    const lUp = runFrom(lBase, UP, "up").map(withF(fL)), lDown = runFrom(lBase, DOWN, "down").reverse().map(withF(fL));
    [lA, lB] = contrary ? [lDown, lUp] : [lUp, lDown];
  }
  const up = rUp.map((n, k) => ({ ...n, lh: lA ? lA[k] : null }));
  const down = rDown.map((n, k) => ({ ...n, lh: lB ? lB[k] : null }));
  const seq = (o.dir === "up" ? up : o.dir === "down" ? down : [...up, ...down.slice(1)]).map((n, i) => ({ ...n, i }));
  const last = seq.length - 1;
  const K = buildChords(sc, T, o.sev, "up"), Y = buildChords(sc, T, o.sev, "down");
  const chordsOk = !both && K.length > 0, accOn = chordsOk && o.acc !== "off";
  const blues = sc.id === "blues";
  const J = seq.map((n) => (accOn ? pickChord(n, n.phase === "down" ? Y : K, blues, o.acc, o.freeIdx) : null));
  const mids = seq.flatMap((n) => notesOf(n).map((x) => x.midi));
  const sMin = Math.min(...mids), sMax = Math.max(...mids);
  const below = mainHand === "right";
  const zone = below ? { lo: sMin - 20, hi: sMin - 1 } : { lo: sMax + 1, hi: sMax + 20 };
  const tonicV = chordsOk ? voice(K[0], null, zone, below) : null;
  const vseq = []; let pv = null;
  J.forEach((ch) => {
    if (!ch) { vseq.push(null); return; }
    const v = pv && pv.key === ch.key ? pv : voice(ch, pv || tonicV, zone, below);
    vseq.push(v); if (v) pv = v;
  });
  const previews = {};
  if (chordsOk) for (const ch of [...K, ...Y]) previews[ch.id] = voice(ch, tonicV, zone, below);
  let lo = sMin, hi = sMax;
  if (accOn) for (const v of [tonicV, ...Object.values(previews)]) if (v) for (const x of v.tones) { lo = Math.min(lo, x.midi); hi = Math.max(hi, x.midi); }
  const P = parentOf(T, sc), sig = signature(P, sc);
  const accid = [];
  for (const n of [...up, ...down].flatMap(notesOf)) if (n.sp.a !== sig.sig[n.sp.L] && !accid.some((x) => x.L === n.sp.L && x.a === n.sp.a)) accid.push(n.sp);
  return { sc, T, seq, last, up, K, Y, J, vseq, previews, tonicV, lo, hi, sMin, sMax, P, sig, accid,
    both, contrary, arp: !!arp, mainHand, chordsOk, accOn,
    hasF: seq.some((n) => n.f != null), hasLF: seq.some((n) => n.lh && n.lh.f != null),
    loopStart: o.dir === "both" ? 1 : 0, et: seq.findIndex((n) => n.phase === "down") };
}

// Clavier de piano en SVG : construction, rendu de l'état, animations.
import { $, restart } from "./dom.js";
import { pcLetters } from "./input.js";
import { Q, press } from "./quiz.js";
import { D, S, currentChord, nm, phaseBounds } from "./state.js";
import { COL, FUNC_COL, FUNC_INK, isBlack, notesOf, stepNotes } from "./theory.js";
import { clamp } from "./util.js";

/* ---------- Clavier SVG ---------- */

export const NS = "http://www.w3.org/2000/svg";
export function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
export const keyPath = (x, y, w, h, r) => `M${x},${y} h${w} v${h - r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - 2 * r)} a${r},${r} 0 0 1 ${-r},${-r} z`;
export const PC_SHARP = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
export const PC_FLAT = { 1: [1, -1], 3: [2, -1], 6: [4, -1], 8: [5, -1], 10: [6, -1] };
export function keyName(m) {
  const pc = m % 12, oct = S.nota === "fr" ? Math.floor(m / 12) - 2 : Math.floor(m / 12) - 1;
  const s = PC_SHARP[pc], n = nm({ L: s[0], a: s[1] });
  return PC_FLAT[pc] ? `${n} ou ${nm({ L: PC_FLAT[pc][0], a: PC_FLAT[pc][1] })} ${oct}` : `${n} ${oct}`;
}
export const KB = { k: new Map(), lo: null, hi: null, narrow: null, ver: -1, lastStep: null, chordSig: null, arcs: new Map(), pills: new Map(), tab: null };
export function kbRange() {
  const narrow = $(".kb-wrap").clientWidth < 700;
  let lo, hi;
  if (narrow) { lo = D.lo - 1; hi = D.hi + 1; while (isBlack(lo)) lo--; while (isBlack(hi)) hi++; }
  else { lo = D.lo - (D.lo % 12); hi = D.hi % 12 === 0 ? D.hi : D.hi + (12 - (D.hi % 12)); }
  return { lo: clamp(lo, 21, 108), hi: clamp(hi, 21, 108), narrow };
}
// Tabulation itinérante : une seule touche dans l'ordre de tabulation, les flèches parcourent le clavier.
export function setTab(m) {
  if (KB.tab === m) return;
  const old = KB.k.get(KB.tab); if (old) old.g.setAttribute("tabindex", -1);
  const k = KB.k.get(m); if (k) k.g.setAttribute("tabindex", 0);
  KB.tab = m;
}
export function focusKey(m) { const k = KB.k.get(m); if (k) { setTab(m); k.g.focus(); } }
export function buildKeyboard() {
  const { lo, hi, narrow } = kbRange();
  const svg = $("#kb");
  if (lo === KB.lo && hi === KB.hi && KB.nota === S.nota) { if (KB.ver !== D.ver) clearOverlays(); KB.ver = D.ver; return; }
  const focused = document.activeElement?.dataset?.midi;
  Object.assign(KB, { lo, hi, narrow, nota: S.nota, ver: D.ver, lastStep: null, chordSig: null, arcs: new Map(), pills: new Map(), k: new Map(), tab: null });
  svg.textContent = "";
  const keys = []; let t = 0;
  for (let m = lo; m <= hi; m++) {
    if (isBlack(m)) keys.push({ midi: m, black: true, x: 40 * t - 12, w: 24, h: 116, cx: 40 * t });
    else { keys.push({ midi: m, black: false, x: 40 * t, w: 40, h: 188, cx: 40 * t + 20 }); t++; }
  }
  KB.W = 40 * t;
  svg.setAttribute("viewBox", `0 0 ${KB.W} 352`);
  // téléphone : touches blanches d'au moins ~25 px, défilement horizontal si besoin, cadré sur la gamme
  svg.style.minWidth = narrow ? Math.round(KB.W * 0.62) + "px" : "";
  svg.setAttribute("aria-label", `Clavier de piano, de ${keyName(lo)} à ${keyName(hi)}. Flèches pour se déplacer, Entrée ou Espace pour jouer.`);
  const defs = el("defs", {}, svg);
  const grad = (id, stops) => { const g = el("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); stops.forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, g)); };
  grad("ivory", [[0, "#e9eaef"], [0.18, "#fbfbfd"], [0.85, "#ffffff"], [1, "#e3e5ea"]]);
  grad("ebony", [[0, "#2c2c30"], [0.82, "#121214"], [1, "#3a3a3f"]]);
  // halo : dégradé radial plutôt qu'un filtre de flou (bien moins coûteux à repeindre, surtout sur Safari)
  const rg = el("radialGradient", { id: "glowG" }, defs);
  KB.glowStops = [[0, 1], [0.3, 0.92], [0.64, 0.45], [1, 0]].map(([o, op]) => el("stop", { offset: o, "stop-opacity": op, style: "transition:stop-color .3s" }, rg));
  KB.glow = el("g", { style: "transition:transform var(--tr) cubic-bezier(.22,.9,.28,1)" }, svg);
  KB.glowE = el("ellipse", { rx: 140, ry: 100, fill: "url(#glowG)", style: "transition:opacity .3s" }, KB.glow);
  el("rect", { x: 0, y: 104, width: KB.W, height: 4, rx: 2, fill: "rgba(0,0,0,.35)" }, svg);
  const kg = el("g", {}, svg);
  for (const k of [...keys.filter((x) => !x.black), ...keys.filter((x) => x.black)]) {
    const outer = el("g", {}, kg);
    const g = el("g", { class: "key", tabindex: -1, role: "button", "aria-label": keyName(k.midi), "data-midi": k.midi }, outer);
    const d = keyPath(k.x + (k.black ? 0 : 0.75), 108, k.w - (k.black ? 0 : 1.5), k.h, k.black ? 5 : 8);
    el("path", { class: "base", d, fill: k.black ? "url(#ebony)" : "url(#ivory)", stroke: k.black ? "#000" : "rgba(0,0,0,.14)", "stroke-width": 1 }, g);
    const tint = el("path", { d, "pointer-events": "none", display: "none" }, g);
    const fill = el("path", { class: "fill", d, "pointer-events": "none", style: "opacity:0" }, g);
    const wrong = el("path", { d: keyPath(k.x, 108, k.w, k.h, 4), fill: "#ff3b30", opacity: 0, "pointer-events": "none", style: "transition:opacity .4s" }, g);
    const dot = el("circle", { cx: k.cx, cy: 108 + k.h - 14, r: 3.2, opacity: 0.6, "pointer-events": "none", display: "none" }, g);
    const lab = el("text", { x: k.cx, y: 108 + k.h - 14, "text-anchor": "middle", class: "mono", "font-size": 11, "font-weight": 500, fill: k.black ? "#fff" : "#1d1d1f", "pointer-events": "none" }, g);
    const letter = el("text", { x: k.cx, y: k.black ? 108 + 20 : 108 + 124, "text-anchor": "middle", class: "mono", "font-size": 10, fill: k.black ? "rgba(255,255,255,.55)" : "rgba(29,29,31,.4)", "pointer-events": "none" }, g);
    const chip = el("g", { "pointer-events": "none", display: "none" }, g);
    const chipR = el("rect", { x: k.cx - 9, y: 108 + (k.black ? k.h - 42 : k.h - 56), width: 18, height: 16, rx: 5, stroke: "rgba(255,255,255,.5)", "stroke-width": 1 }, chip);
    const chipT = el("text", { x: k.cx, y: 108 + (k.black ? k.h - 30 : k.h - 44), "text-anchor": "middle", class: "mono", "font-size": 11, "font-weight": 600, fill: "#fff" }, chip);
    const hint = el("path", { class: "hint", d: keyPath(k.x + 1.5, 109.5, k.w - 3, k.h - 3, 4), fill: "none", stroke: "#0A84FF", "stroke-width": 2.5, "pointer-events": "none", display: "none" }, g);
    g.addEventListener("pointerdown", (e) => { e.preventDefault(); press(k.midi, "click", e.timeStamp); });
    g.addEventListener("focus", () => setTab(k.midi));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) press(k.midi, "click", e.timeStamp); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); focusKey(clamp(k.midi + (e.key === "ArrowRight" ? 1 : -1), KB.lo, KB.hi)); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); focusKey(e.key === "Home" ? KB.lo : KB.hi); }
    });
    KB.k.set(k.midi, { ...k, outer, g, tint, fill, wrong, dot, lab, letter, chip, chipR, chipT, hint });
  }
  KB.bracket = el("g", { "pointer-events": "none" }, svg);
  KB.ripples = el("g", { "pointer-events": "none" }, svg);
  KB.arcG = el("g", { "pointer-events": "none" }, svg);
  KB.pillG = el("g", { "pointer-events": "none" }, svg);
  // une bille par main (la seconde ne sert que mains ensemble)
  KB.balls = [0, 1].map(() => {
    const g = el("g", { "pointer-events": "none", style: "transition:transform var(--tr) cubic-bezier(.22,.9,.28,1),opacity .3s" }, svg);
    const inner = el("g", { class: "idle" }, g);
    const b1 = el("circle", { r: 14, opacity: 0.25 }, inner);
    const b2 = el("circle", { r: 9, stroke: "#fff", "stroke-width": 2 }, inner);
    el("circle", { r: 3, cx: -2.5, cy: -2.5, fill: "#fff", opacity: 0.85 }, inner);
    return { g, inner, b1, b2 };
  });
  setTab(focused && KB.k.has(+focused) ? +focused : KB.k.has(D.sMin) ? D.sMin : lo);
  if (focused && KB.k.has(+focused)) KB.k.get(+focused).g.focus();
  if (narrow) requestAnimationFrame(() => {
    const wrap = $(".kb-wrap"), k = KB.k.get(D.sMin), sc = svg.getBoundingClientRect().width / KB.W;
    if (k) wrap.scrollLeft = Math.max(0, k.x * sc - 24);
  });
}
export function clearOverlays() {
  KB.arcG.textContent = ""; KB.pillG.textContent = ""; KB.bracket.textContent = "";
  KB.arcs = new Map(); KB.pills = new Map(); KB.chordSig = null; KB.lastStep = null;
}
export function renderKeyboard() {
  const seq = D.seq, step = S.step, { er } = phaseBounds();
  const N = step >= 0 ? seq[step] : null, C = N || seq[0];
  const trail = new Map();
  for (let r = er; r < step; r++) for (const x of notesOf(seq[r])) trail.set(x.midi, x);
  const cur = new Map(N ? notesOf(N).map((x) => [x.midi, x]) : []);
  for (const m of cur.keys()) trail.delete(m);
  const all = new Map();
  for (const n of seq) for (const x of notesOf(n)) if (!all.has(x.midi)) all.set(x.midi, x);
  const ch = currentChord();
  const tones = new Map((ch?.tones || []).map((t) => [t.midi, t.role]));
  const fcol = ch ? FUNC_COL[ch.ch.func] : "#000";
  const csig = ch ? ch.sig + S.nota : null, chordChanged = csig !== KB.chordSig;
  KB.chordSig = csig;
  const next = seq[step + 1];
  const hints = new Set(S.mode === "quiz" && S.help && !Q.done && next ? stepNotes(next).filter((m) => !Q.got.includes(m)) : []);
  const beat = 60 / S.bpm;
  $("#kb").style.setProperty("--tr", clamp(0.85 * beat, 0.14, 0.5) + "s");
  const letters = S.pckeys ? pcLetters() : new Map();
  for (const [midi, K] of KB.k) {
    const c = cur.get(midi), tr = trail.get(midi), l = c || tr, a = all.get(midi);
    K.g.style.transform = c ? "translateY(5px)" : "";
    K.fill.setAttribute("fill", l ? COL[l.c] : a ? COL[a.c] : "#000");
    K.fill.style.opacity = c ? 0.95 : tr ? (K.black ? 0.6 : 0.34) : 0;
    if (tones.has(midi)) {
      K.tint.setAttribute("display", ""); K.tint.setAttribute("fill", fcol); K.tint.setAttribute("fill-opacity", K.black ? 0.6 : 0.32);
      K.chip.setAttribute("display", ""); K.chipR.setAttribute("fill", fcol); K.chipT.setAttribute("fill", FUNC_INK[ch.ch.func]); K.chipT.textContent = tones.get(midi);
      if (chordChanged) { restart(K.tint, "rise"); restart(K.chip, "pop"); }
    } else { K.tint.setAttribute("display", "none"); K.chip.setAttribute("display", "none"); }
    K.dot.setAttribute("display", a && !l ? "" : "none");
    if (a) K.dot.setAttribute("fill", COL[a.c]);
    K.lab.textContent = l ? l.label : "";
    if (K.black) K.lab.setAttribute("fill", c ? "#111" : "#fff");
    K.lab.style.opacity = c ? 1 : 0.75;
    K.letter.textContent = letters.get(midi) || "";
    K.hint.setAttribute("display", hints.has(midi) ? "" : "none");
  }
  // arcs du trajet (phase en cours), une série par main
  const want = new Set();
  for (let r = er + 1; r <= step; r++) {
    for (const h of [0, 1]) {
      const A = h ? seq[r - 1].lh : seq[r - 1], B = h ? seq[r].lh : seq[r];
      if (!A || !B) continue;
      const id = h ? "L" + r : String(r);
      want.add(id);
      let p = KB.arcs.get(id);
      if (!p) {
        const a = KB.k.get(A.midi), b = KB.k.get(B.midi);
        if (!a || !b) continue;
        const hgt = 22 + Math.min(60, 0.55 * Math.abs(b.cx - a.cx));
        p = el("path", { class: "arc", d: `M${a.cx},50 Q${(a.cx + b.cx) / 2},${50 - hgt} ${b.cx},50`, pathLength: 1, fill: "none", stroke: COL[B.c], "stroke-width": 3, "stroke-linecap": "round" }, KB.arcG);
        KB.arcs.set(id, p);
      }
      const age = step - r;
      p.style.opacity = age === 0 ? 0.95 : age < 4 ? 0.5 : 0.2;
    }
  }
  for (const [r, p] of KB.arcs) if (!want.has(r)) { p.remove(); KB.arcs.delete(r); }
  // pastilles de nom
  const items = [...trail.values(), ...cur.values()];
  const wantP = new Set();
  for (const n of items) {
    const name = nm(n.sp), key = n.midi + "|" + name;
    wantP.add(key);
    let p = KB.pills.get(key);
    if (!p) {
      const k = KB.k.get(n.midi); if (!k) continue;
      const w = 24 + 6.4 * Math.max(0, [...name].length - 2);
      const g = el("g", { transform: `translate(${k.cx} ${k.black ? 77 : 94})` }, KB.pillG);
      const gi = el("g", { class: "pop" }, g);
      const rect = el("rect", { x: -w / 2, y: -10, width: w, height: 20, rx: 10, fill: COL[n.c] }, gi);
      const tx = el("text", { x: 0, y: 4, "text-anchor": "middle", class: "mono", "font-size": 11, "font-weight": 600, fill: "#111" }, gi);
      tx.textContent = name;
      p = { g, rect }; KB.pills.set(key, p);
    }
    p.rect.setAttribute("opacity", cur.has(n.midi) ? 1 : 0.8);
  }
  for (const [k, p] of KB.pills) if (!wantP.has(k)) { p.g.remove(); KB.pills.delete(k); }
  // étiquette d'accord
  if (chordChanged) {
    KB.bracket.textContent = "";
    if (ch) {
      const xs = ch.tones.map((t) => KB.k.get(t.midi)?.cx).filter((x) => x != null);
      if (xs.length) {
        const p = Math.min(...xs) - 10, m = Math.max(...xs) + 10, label = `${ch.ch.numeral}   ${nm(ch.ch.root)}${ch.ch.sym}`;
        const w = 32 + 7.4 * [...label].length, cxm = clamp((p + m) / 2, w / 2 + 2, KB.W - w / 2 - 2);
        const g = el("g", { class: "rise" }, KB.bracket);
        el("path", { d: `M${p},304 v6 H${m} v-6`, fill: "none", stroke: fcol, "stroke-width": 2.5, "stroke-linejoin": "round" }, g);
        el("rect", { x: cxm - w / 2, y: 316, width: w, height: 28, rx: 14, fill: fcol }, g);
        el("text", { x: cxm, y: 334, "text-anchor": "middle", class: "mono", "font-size": 13, "font-weight": 600, fill: FUNC_INK[ch.ch.func] }, g).textContent = label;
      }
    }
  }
  // halo, billes, ondes
  const ck = KB.k.get(C.midi);
  if (ck) {
    KB.glow.style.transform = `translate(${ck.cx}px,138px)`;
    KB.glowStops.forEach((s) => (s.style.stopColor = COL[C.c]));
    KB.glowE.style.opacity = N ? 0.32 : 0.1;
  }
  [C, C.lh].forEach((n, h) => {
    const B = KB.balls[h], k = n && KB.k.get(n.midi);
    if (!k) { B.g.style.opacity = 0; return; }
    B.g.style.transform = `translate(${k.cx}px,50px)`; B.g.style.opacity = N ? 1 : 0.55;
    B.b1.setAttribute("fill", COL[n.c]); B.b2.setAttribute("fill", COL[n.c]);
    if (step !== KB.lastStep) {
      if (N) { B.inner.classList.remove("idle"); restart(B.inner, "hop"); ripple(n.midi, COL[n.c], 2.5); }
      else { B.inner.classList.remove("hop"); B.inner.classList.add("idle"); }
    }
  });
  KB.lastStep = step;
}
export function ripple(midi, color, w) {
  const k = KB.k.get(midi); if (!k) return;
  const e = el("ellipse", { class: "ripple", cx: k.cx, cy: 108 + k.h - 6, rx: 16, ry: 6, fill: "none", stroke: color, "stroke-width": w }, KB.ripples);
  setTimeout(() => e.remove(), 800);
}
export const flash = (midi) => ripple(midi, "#0A84FF", 2);
export function shake(midi) {
  const k = KB.k.get(midi); if (!k) return;
  restart(k.outer, "shake"); k.wrong.setAttribute("opacity", 0.55);
  clearTimeout(k.wt); k.wt = setTimeout(() => k.wrong.setAttribute("opacity", 0), 340);
}

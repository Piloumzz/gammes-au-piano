// Rendu HTML et mise à jour centrale de l'état.
import { setVolumes } from "./audio.js";
import { IO } from "./backup.js";
import { $, isMobile, put, restart, setHTML } from "./dom.js";
import { KEYLBL, MIDI, pcShift } from "./input.js";
import { buildKeyboard, renderKeyboard } from "./keyboard.js";
import { stopPlayback } from "./player.js";
import { Q, resetQuiz } from "./quiz.js";
import { D, S, STATS, derive, level, nm, phaseBounds, saveSettings, statKey, statKeyFor } from "./state.js";
import { COL, FLAT_ORDER, FUNC_COL, FUNC_NAME, IV_NAME, NAT, SCALES, SHARP_ORDER, STEP_NAME, accStr, arpDegs, chooseTonic, formula } from "./theory.js";
import { renderStage, syncWake, wakeSupported } from "./stage.js";
import { esc } from "./util.js";

/* ---------- Mise à jour centrale ---------- */
// Tout changement passe ici : l'état et ses dérivés sont recalculés AVANT le rendu,
// donc aucun rendu ne voit une séquence et un index incohérents.
// Seules les zones concernées sont redessinées : un réglage absent de PARTIAL redessine tout.

export const SEQ_KEYS = ["tonic", "scale", "oct", "dir", "hand", "motion", "ex", "mode", "enh"];
export const PARTIAL = {
  bpm: [], sound: ["sw"], metro: ["sw"], countin: ["sw"], loop: ["sw"], help: ["sw"],
  panel: ["panel"], pckeys: ["inputs"], midiEcho: ["inputs"], latency: ["inputs"], fold: ["left", "right"],
  acc: ["kb", "right", "panel"], sev: ["kb", "right", "panel"], freeIdx: ["kb", "right"],
  pedal: ["inputs"], wake: ["inputs"], volPiano: [], volAcc: [], volMetro: [], // les curseurs se mettent à jour seuls
};
export const VOL_KEYS = { volPiano: "piano", volAcc: "acc", volMetro: "metro" };
export const applyVolumes = () => setVolumes({ piano: S.volPiano, acc: S.volAcc, metro: S.volMetro });
export function update(p) {
  const prev = { ...S };
  Object.assign(S, p);
  const seqChanged = SEQ_KEYS.some((k) => k in p && p[k] !== prev[k]);
  if ("scale" in p && p.scale !== prev.scale) S.freeIdx = 0;
  if (seqChanged || (("bpm" in p || "metro" in p) && Q.rhythm && !Q.done)) { stopPlayback(); resetQuiz(); S.step = -1; }
  derive(); saveSettings();
  if (Object.keys(VOL_KEYS).some((k) => k in p)) applyVolumes();
  if ("wake" in p) syncWake();
  const parts = new Set(); let full = false;
  for (const k in p) {
    if (p[k] === prev[k]) continue;
    if (!PARTIAL[k]) { full = true; break; }
    PARTIAL[k].forEach((x) => parts.add(x));
  }
  if (full) return renderAll();
  if (parts.has("kb")) buildKeyboard();
  if (parts.has("left")) renderLeft();
  if (parts.has("right")) renderRight(); else if (parts.has("inputs")) renderInputs();
  if (parts.has("sw")) renderSwitches();
  if (parts.has("panel")) renderPanel();
  renderStepAll();
  if (parts.size) syncThumbs();
}
/* ---------- Rendu HTML ---------- */
export const ICON = {
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.6v10.8c0 .6.7 1 1.2.7l8.4-5.4c.5-.3.5-1 0-1.3L5.7 1.9c-.5-.3-1.2.1-1.2.7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="2.5" width="3.2" height="11" rx="1.1" fill="currentColor"/><rect x="9.3" y="2.5" width="3.2" height="11" rx="1.1" fill="currentColor"/></svg>',
  restart: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.2 10a5.8 5.8 0 1 0 1.7-4.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M5.6 2.6v3.6h3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shuffle: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h2.6c1.6 0 2.6.8 3.5 2.2l1.8 3.6c.9 1.4 1.9 2.2 3.5 2.2H17M3 14h2.6c1.3 0 2.2-.5 3-1.5M11.4 7.5c.8-1 1.7-1.5 3-1.5H17M14.8 3.8 17 6l-2.2 2.2M14.8 11.8 17 14l-2.2 2.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4 6.6 11.4 12.6 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  midi: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="5" width="15" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 5v6M10 5v6M13.5 5v6" stroke="currentColor" stroke-width="1.5"/></svg>',
  install: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9M6.2 8.6 10 12.4l3.8-3.8M4 14.5v.8c0 .9.7 1.7 1.7 1.7h8.6c.9 0 1.7-.8 1.7-1.7v-.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fs: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fsExit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 3.5v4h-4M12.5 3.5v4h4M7.5 16.5v-4h-4M12.5 16.5v-4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  stage: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="9.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 13v3.5M6 17h8M6.5 6.5h7M6.5 9.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  timer: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="11" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 7.6V11l2.2 1.6M8 2.8h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export const seg = (key, label, opts) =>
  `<div class="seg" role="group" aria-label="${label}" data-seg="${key}"><span class="thumb" aria-hidden="true"></span>${opts.map(([v, l, dis]) =>
    `<button type="button" data-set="${key}" data-val='${JSON.stringify(v)}' data-fid="${key}-${v}" aria-pressed="${S[key] === v}"${dis ? " disabled" : ""}>${l}</button>`).join("")}</div>`;
export const sw = (key, label, disabled) =>
  `<button type="button" class="chip" role="switch" data-toggle="${key}" data-fid="sw-${key}" aria-checked="${!!S[key]}"${disabled ? " disabled" : ""}>${label}</button>`;

/* Cartes repliables sur téléphone : l'en-tête devient un bouton et résume le réglage en cours. */
export const folded = (k) => isMobile() && !!S.fold[k];
export const cardCls = (k, extra = "") => `card${extra}${folded(k) ? " folded" : ""}`;
export function cardHead(k, title, sum, extra = "") {
  if (!isMobile()) return `<div class="card-head"><h2>${title}</h2>${extra}</div>`;
  const open = !S.fold[k];
  return `<div class="card-head"><h2 class="fold-h"><button type="button" class="fold" data-fold="${k}" data-fid="fold-${k}" aria-expanded="${open}">`
    + `<span>${title}</span><span class="sum">${open ? "" : sum}</span>${ICON.chev}</button></h2>${open ? extra : ""}</div>`;
}

/* Contrôles segmentés : le curseur glisse de l'ancienne position vers la nouvelle,
   même quand le contrôle vient d'être reconstruit. */
export const THUMB = {};
export const thumbStyle = (p) => ({ transform: `translate(${p.x}px,${p.y}px)`, width: p.w + "px", height: p.h + "px" });
export function syncThumbs() {
  document.querySelectorAll(".seg").forEach((g) => {
    const t = g.querySelector(".thumb"), b = g.querySelector('[aria-pressed="true"]'), k = g.dataset.seg;
    if (!t) return;
    if (!b || !b.offsetWidth) { t.style.opacity = 0; return; }
    const pos = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }, prev = THUMB[k];
    if (prev && !t._set) { t.style.transition = "none"; Object.assign(t.style, thumbStyle(prev)); void t.offsetWidth; t.style.transition = ""; }
    Object.assign(t.style, thumbStyle(pos)); t.style.opacity = 1; t._set = true; THUMB[k] = pos;
  });
}

export function renderTop() {
  put($("#topSegs"), seg("mode", "Mode", [["listen", "Écoute"], ["quiz", "Quiz"]]) + seg("nota", "Notation", [["fr", "Do ré mi"], ["en", "C D E"]]));
}
export function renderHead() {
  const sub = D.arp ? `arpège ${D.sc.name.toLowerCase()}` : D.sc.name.toLowerCase();
  const title = `${nm(D.T)} <span>${sub}</span>`, h = $("#hTitle");
  if (h._h !== title) { h._h = title; h.innerHTML = title; restart(h, "swap"); }
  const { er, el: e2 } = phaseBounds(), seg2 = D.seq.slice(er, e2 + 1);
  setHTML($("#hNotes"), seg2.map((n) => `<span class="${S.step === n.i ? "on" : ""}" style="--c:${COL[n.c]}">${nm(n.sp)}</span>`).join(""));
}
export function initControls() {
  // .transport : simple regroupement sur ordinateur (display:contents), barre fixe en bas d'écran sur téléphone
  $("#controls").innerHTML = `
    <div class="transport" id="transport" role="region" aria-label="Lecture et tempo">
      <div class="tp-main">
        <button type="button" class="play" data-act="main" id="bMain"></button>
        <button type="button" class="icon-btn" data-act="restart" id="bRestart">${ICON.restart}</button>
        <div class="status" id="qStatus" hidden></div>
      </div>
      <div class="tempo-box"><label for="tempo">Tempo</label>
        <input type="range" id="tempo" min="30" max="200" step="2" aria-label="Tempo, noires par minute">
        <span class="val" id="tempoV"></span></div>
    </div>
    <div class="sws" id="switches"></div>`;
  $("#tempo").addEventListener("input", (e) => update({ bpm: Number(e.target.value) }));
  placeTransport();
}
/* Sur téléphone, la barre de transport est fixée en bas de l'écran. Elle doit sortir de la carte :
   un ancêtre avec backdrop-filter devient le référentiel de position:fixed et la garderait prisonnière. */
export function placeTransport() {
  const tr = $("#transport"), home = $("#controls");
  if (isMobile()) { if (tr.parentNode !== document.body) document.body.appendChild(tr); }
  else if (tr.parentNode !== home) home.prepend(tr);
}
export function renderControls() {
  const quiz = S.mode === "quiz", running = Q.rhythm && !Q.done;
  const [icon, txt, aria] = quiz ? (running ? ["pause", "Arrêter", "Arrêter l'essai en rythme"] : ["play", "En rythme", "Démarrer un essai en rythme, avec décompte"])
    : S.playing ? ["pause", "Pause", "Pause"] : ["play", "Jouer", "Jouer"];
  const b = $("#bMain");
  setHTML(b, ICON[icon] + `<span>${txt}</span>`);
  b.setAttribute("aria-label", aria);
  b.classList.toggle("on", icon === "pause");
  const st = $("#qStatus"); st.hidden = !quiz;
  if (quiz) setHTML(st, Q.done ? `<span class="ok">Réussi</span>` : `<b>${S.step + 1}</b><span> / ${D.seq.length}</span>`);
  const r = $("#bRestart"), rl = quiz ? "Recommencer" : "Rejouer depuis le début";
  r.setAttribute("aria-label", rl); r.title = rl;
  const t = $("#tempo"); if (+t.value !== S.bpm) t.value = S.bpm;
  t.style.setProperty("--p", ((S.bpm - 30) / 170) * 100 + "%");
  setHTML($("#tempoV"), `<b>${S.bpm}</b> bpm`);
}
// Les interrupteurs ne sont reconstruits qu'au changement de réglage, jamais à chaque note.
export function renderSwitches() {
  const quiz = S.mode === "quiz";
  put($("#switches"), sw("sound", "Son") + sw("metro", "Métronome") + (quiz ? sw("help", "Aide") : sw("countin", "Décompte") + sw("loop", "Boucle")));
}
export const nextLabel = (n) => (n.lh ? `MD ${nm(n.sp)} · MG ${nm(n.lh.sp)}` : nm(n.sp));
export function renderQuizBar() {
  const bar = $("#quizbar");
  bar.hidden = S.mode !== "quiz";
  if (bar.hidden) return;
  const rec = STATS[statKey()];
  const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
  const best = rec
    ? `${plural(rec.n, "essai")}, record : ${plural(rec.bestErr, "erreur")}${rec.bestTime ? ` en ${rec.bestTime.toFixed(1)} s` : ""}${rec.bestAcc != null ? `, rythme ${rec.bestAcc} %` : ""}${rec.bestBpm ? `, tempo propre ${rec.bestBpm} bpm` : ""}`
    : "Premier essai sur cet exercice";
  let main;
  if (Q.done && Q.result) {
    const r = Q.result;
    const stats = [`<div class="stat"><b>${r.time.toFixed(1)} s</b><span>Durée</span></div>`,
      `<div class="stat ${r.errors ? "warn" : "ok"}"><b>${r.errors}</b><span>${r.errors > 1 ? "Erreurs" : "Erreur"}</span></div>`];
    if (r.acc != null) {
      stats.push(`<div class="stat ${r.acc >= 90 ? "ok" : "warn"}"><b>${r.acc} %</b><span>Notes à ±${r.tol} ms</span></div>`);
      stats.push(`<div class="stat"><b>${r.meanAbs} ms</b><span>${Math.abs(r.bias) >= 15 ? (r.bias < 0 ? "Écart moyen, tu presses" : "Écart moyen, tu traînes") : "Écart moyen"}</span></div>`);
    } else if (r.reg != null) stats.push(`<div class="stat"><b>${r.reg} %</b><span>Régularité, ♩ ≈ ${r.bpm}</span></div>`);
    if (r.touch) {
      stats.push(`<div class="stat"><b>${r.touch.vel} ± ${r.touch.velSd}</b><span>Vélocité MIDI</span></div>`);
      if (r.touch.legato != null) stats.push(`<div class="stat"><b>${r.touch.legato} %</b><span>Lié, ${r.touch.gap > 0 ? `blanc médian ${r.touch.gap} ms` : `chevauchement ${-r.touch.gap} ms`}</span></div>`);
    }
    if (r.clean && r.bpmPlayed === S.bpm && S.bpm < 200)
      stats.push(`<button type="button" class="pill install" data-act="tempoUp" data-fid="tempoUp">Propre : monter à ${Math.min(200, S.bpm + 4)} bpm</button>`);
    main = `<div class="stats">${stats.join("")}</div>`;
  } else {
    const next = D.seq[S.step + 1];
    const how = D.both ? "Les deux notes de chaque pas, ensemble." : "Joue les notes dans l'ordre, ou lance un essai en rythme.";
    main = `<div class="qmsg"><span>${Q.rhythm ? "Une note par temps, après le décompte." : how}</span>
      <span class="next">Prochaine <b>${S.help && next ? nextLabel(next) : "?"}</b></span><span class="next">Erreurs <b>${Q.errors}</b></span></div>`;
  }
  setHTML(bar, main + `<p class="best">${best}</p>`);
}
export function renderInputs() {
  const box = $("#inputs"); if (!box) return;
  const k = (c) => `<kbd>${esc(KEYLBL[c])}</kbd>`;
  const sum = MIDI.ok ? "MIDI" : S.pckeys ? "Clavier d'ordinateur" : "Souris ou tactile";
  const open = !folded("inputs");
  put(box, `${cardHead("inputs", "Jouer avec", sum)}
    ${open ? `<div class="chips">
      <button type="button" class="pill${MIDI.ok ? " on" : ""}" data-act="midi" data-fid="midi">${ICON.midi}<span>${MIDI.ok ? "MIDI connecté" : "Clavier MIDI"}</span></button>
      <button type="button" class="pill" data-act="calib" data-fid="calib" title="Calibrer la latence (quiz en rythme)">${ICON.timer}<span>Latence ${S.latency > 0 ? "+" : ""}${S.latency} ms</span></button>
      ${MIDI.ok ? sw("midiEcho", "Son de l'appli") : ""}
      ${MIDI.ok ? sw("pedal", "Pédale : relancer") : ""}
      ${sw("pckeys", "Clavier de l'ordinateur")}
      ${wakeSupported() ? sw("wake", "Écran toujours allumé") : ""}
    </div>
    ${S.pckeys ? `<div class="keys"><span>${["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK"].map(k).join("")}</span><span>${["KeyW", "KeyE", "KeyT", "KeyY", "KeyU"].map(k).join("")} noires</span><span>${k("KeyZ")}${k("KeyX")} octave${pcShift ? ` ${pcShift > 0 ? "+" : ""}${pcShift}` : ""}</span></div>` : ""}
    ${MIDI.status ? `<p class="foot">${esc(MIDI.status)}</p>`
      : !navigator.requestMIDIAccess ? `<p class="foot">Pas de MIDI dans ce navigateur (Safari, iPhone, iPad) : joue à l'écran ou au clavier d'ordinateur, ou utilise Chrome ou Edge sur ordinateur ou Android.</p>` : ""}
    ${MIDI.ok && S.pedal ? `<p class="foot">Mains libres : pédale de sustain pour lancer un essai en rythme, tonique rejouée pour recommencer.</p>` : ""}` : ""}`);
}
export function renderLeft() {
  const groups = [...new Set(SCALES.map((s) => s.group))];
  const LV = ["", "var(--warn)", "var(--accent)", "var(--good)"];
  const tonics = Array.from({ length: 12 }, (_, pc) => {
    const T = chooseTonic(pc, D.sc, S.enh), lv = level(STATS[statKeyFor(pc)]);
    const lvTxt = ["", ", essayée", ", réussie sans erreur", ", maîtrisée"][lv];
    return `<button type="button" data-set="tonic" data-val="${pc}" data-fid="t${pc}" aria-pressed="${pc === S.tonic}" aria-label="${nm(T)}${lvTxt}">${nm(T)}${lv ? `<i style="background:${LV[lv]}" aria-hidden="true"></i>` : ""}</button>`;
  }).join("");
  const rnd = `<button type="button" class="pill" data-act="random" data-fid="random" title="Tire une tonique, en privilégiant celles pas encore maîtrisées">${ICON.shuffle}<span>Au hasard</span></button>`;
  put($("#left"), `
    <section class="${cardCls("tonic")}">
      ${cardHead("tonic", "Tonique", nm(D.T), rnd)}
      <div class="tonics" role="group" aria-label="Tonique">${tonics}</div>
      <div class="field"><span>Touches noires</span>${seg("enh", "Écriture des toniques noires", [["sharp", "♯"], ["auto", "Auto"], ["flat", "♭"]])}</div>
    </section>
    <section class="${cardCls("scale", " grow")}">
      ${cardHead("scale", "Gamme", D.sc.name)}
      <div class="scroll-y">${groups.map((g) => `<div class="group"><h3>${g}</h3><div class="list">${SCALES.filter((s) => s.group === g).map((s) =>
        `<button type="button" data-set="scale" data-val='"${s.id}"' data-fid="s-${s.id}" aria-pressed="${s.id === S.scale}" title="${formula(s)}"><span class="nm">${s.name}</span><span class="f">${formula(s)}</span>${ICON.check}</button>`).join("")}</div></div>`).join("")}</div>
    </section>`);
}
export function accompNote() {
  const blues = D.sc.id === "blues", hands = S.hand === "right" ? ["droite", "gauche"] : ["gauche", "droite"];
  if (D.both) return D.contrary
    ? "Mains ensemble en mouvement contraire : départ à l'unisson, les mains s'écartent puis se rejoignent. Chaque main lit la forme de la gamme qui correspond à son propre sens."
    : "Mains ensemble en mouvement parallèle, à une octave d'écart.";
  if (!D.chordsOk) return "Gamme symétrique : pas d'accords diatoniques, donc pas d'accompagnement.";
  if (S.acc === "off") return `Pas d'accords : la gamme seule, à la main ${hands[0]}.`;
  return `La main ${hands[0]} joue la gamme, la main ${hands[1]} les accords, placés juste ${S.hand === "right" ? "sous" : "au-dessus de"} la gamme et enchaînés par le renversement le plus proche. `
    + (S.acc === "simple" ? "Chaque note reçoit le premier accord parmi I, V et IV qui la contient." : S.acc === "degree" ? "Chaque note reçoit l'accord bâti sur son degré." : "Touche un accord pour le garder et l'entendre.")
    + (blues ? " En blues : septièmes de dominante sur I, IV et V." : "");
}
export const HAND_TXT = { right: "MD", left: "MG", both: "2 mains" }, DIR_TXT = { up: "montée", down: "descente", both: "aller-retour" };
export const ACC_TXT = { off: "Aucun", simple: "I IV V", degree: "Degrés", free: "Libre" };
export function renderRight() {
  const blues = D.sc.id === "blues", phase = phaseBounds().en, set = phase === "down" ? D.Y : D.K;
  const setSum = [D.arp ? "Arpège" : "Gamme", `${S.oct} oct.`, D.both ? (D.contrary ? "contraire" : "parallèle") : HAND_TXT[S.hand], DIR_TXT[S.dir]].join(" · ");
  let body;
  if (!D.chordsOk) body = `<p class="foot">${D.both ? "Les deux mains jouent la gamme : pas d'accompagnement." : "Gamme symétrique : pas d'accords diatoniques."}</p>`;
  else {
    const chords = set.map((ch) => {
      const on = S.acc === "free" && Math.min(S.freeIdx, set.length - 1) === ch.idx;
      return `<button type="button" class="chord" data-act="chord" data-idx="${ch.idx}" data-fid="c${ch.idx}" aria-pressed="${on}" style="--f:${FUNC_COL[ch.func]}" title="${FUNC_NAME[ch.func]}" aria-label="${ch.numeral} ${nm(ch.root)}${ch.sym}, ${FUNC_NAME[ch.func]}"><b>${ch.numeral}</b> <span>${nm(ch.root)}${ch.sym}</span></button>`;
    }).join("");
    body = `${seg("acc", "Accompagnement", [["off", "Aucun"], ["simple", "I IV V"], ["degree", "Degrés"], ["free", "Libre"]])}
      <div class="chords" role="group" aria-label="Accords de la gamme">${chords}</div>
      <div class="legend">${["T", "S", "D"].map((f) => `<span><i style="background:${FUNC_COL[f]}"></i>${FUNC_NAME[f]}</span>`).join("")}</div>`;
  }
  put($("#right"), `
    <section class="${cardCls("settings")}">
      ${cardHead("settings", "Réglages", setSum)}
      <div class="fields">
        <div class="field"><span>Exercice</span>${seg("ex", "Exercice", [["scale", "Gamme"], ["arp", "Arpège", !arpDegs(D.sc)]])}</div>
        <div class="field"><span>Octaves</span>${seg("oct", "Octaves", [[1, "1"], [2, "2"]])}</div>
        <div class="field"><span>Main</span>${seg("hand", "Main qui joue", [["right", "Droite"], ["left", "Gauche"], ["both", "Deux"]])}</div>
        ${D.both ? `<div class="field"><span>Mouvement</span>${seg("motion", "Mouvement des mains", [["parallel", "Parallèle"], ["contrary", "Contraire"]])}</div>` : ""}
        <div class="field stack"><span>Sens</span>${seg("dir", "Sens", [["up", "Montée"], ["down", "Descente"], ["both", "Aller-retour"]])}</div>
      </div>
    </section>
    <section class="${cardCls("chords")}">
      ${cardHead("chords", "Accords", D.chordsOk ? ACC_TXT[S.acc] : "Aucun", D.chordsOk ? sw("sev", "7e", blues) : "")}
      ${body}
    </section>
    <section class="${cardCls("inputs")}" id="inputs"></section>
    <section class="${cardCls("vol")}">
      ${cardHead("vol", "Volumes", `${S.volPiano} · ${S.volAcc} · ${S.volMetro}`)}
      ${folded("vol") ? "" : `<div class="fields">${volRow("volPiano", "Piano")}${volRow("volAcc", "Accords")}${volRow("volMetro", "Métronome")}</div>`}
    </section>`);
  renderInputs();
}
const volRow = (k, l) => `<div class="field vol"><label for="${k}">${l}</label>`
  + `<input type="range" id="${k}" data-vol="${k}" data-fid="${k}" min="0" max="100" step="5" value="${S[k]}" style="--p:${S[k]}%">`
  + `<span class="val" aria-hidden="true">${S[k]}</span></div>`;
export function renderPanel() {
  put($("#panelTabs"), seg("panel", "Panneau d'informations", [["anat", "Anatomie"], ["staff", "Portée"], ["about", "À propos"]]));
  $("#anatBox").hidden = S.panel !== "anat";
  $("#desc").hidden = S.panel !== "about";
  renderDesc();
}
export function renderAnatomy() {
  const { en, er, el: e2 } = phaseBounds(), seg2 = D.seq.slice(er, e2 + 1);
  setHTML($("#panelInfo"), S.panel === "anat" ? (en === "up" ? "Montée" : "Descente") + (D.both ? " de la MD" : "") : "");
  if (S.panel !== "anat") return;
  const cell = (n, inner) => `<div class="c${n.i === S.step ? " on" : ""}">${inner}</div>`;
  const head = (t) => `<div class="h">${t}</div>`;
  const ivName = D.arp ? (x) => IV_NAME[x] || String(x) : STEP_NAME;
  let h = head("Degré") + seg2.map((n) => cell(n, `<span class="dg" style="--c:${COL[n.c]}">${n.label}</span>`)).join("");
  h += head(D.both ? "Note MD" : "Note") + seg2.map((n) => cell(n, `<span class="nm">${nm(n.sp)}</span>`)).join("");
  if (D.both) h += head("Note MG") + seg2.map((n) => cell(n, `<span class="nm">${nm(n.lh.sp)}</span>${D.contrary ? `<span class="xs">${n.lh.label}</span>` : ""}`)).join("");
  h += head(D.arp ? "Intervalle" : "Écart") + seg2.map((n, t) => cell(n, `<span class="xs">${t === 0 ? "" : ivName(Math.abs(n.midi - seg2[t - 1].midi))}</span>`)).join("");
  if (D.accOn) h += head("Accord") + seg2.map((n) => { const v = D.vseq[n.i]; return cell(n, v ? `<span class="ch" style="--c:${FUNC_COL[v.ch.func]}">${v.ch.numeral}</span><span class="xs">${nm(v.ch.root)}${v.ch.sym}</span>` : ""); }).join("");
  if (D.hasF) h += head(D.mainHand === "right" ? "Doigté MD" : "Doigté MG") + seg2.map((n) => cell(n, `<span class="fg">${n.f ?? ""}</span>`)).join("");
  if (D.hasLF) h += head("Doigté MG") + seg2.map((n) => cell(n, `<span class="fg">${n.lh.f ?? ""}</span>`)).join("");
  if (S.mode === "quiz" && Q.rhythm && Q.devs.length) h += head("Timing") + seg2.map((n) => {
    const d = Q.devs[n.i]; if (d == null) return cell(n, "");
    const ms = Math.round(d * 1000), ok = Math.abs(d) <= Q.rhythm.tol;
    return cell(n, `<span class="xs ${ok ? "ok" : "bad"}">${ms > 0 ? "+" : ""}${ms}</span>`);
  }).join("");
  // vélocité MIDI de chaque note jouée (main principale) : la régularité de la frappe se lit d'un coup d'œil
  const vel = new Map(Q.strokes.filter((s) => s.hand === "r" && s.vel != null).map((s) => [s.step, s.vel]));
  if (S.mode === "quiz" && vel.size) h += head("Vélocité") + seg2.map((n) => cell(n, vel.has(n.i) ? `<span class="xs">${vel.get(n.i)}</span>` : "")).join("");
  setHTML($("#anat"), `<div class="anat" style="grid-template-columns:auto repeat(${seg2.length},minmax(44px,1fr))">${h}</div>`);
}
export function renderDesc() {
  const box = $("#desc"); if (!box || S.panel !== "about") return;
  const sc = D.sc, sig = D.sig;
  const sigTxt = sc.noSig ? "Aucune <small>gamme symétrique : altérations écrites devant les notes</small>"
    : sig.list.length ? `${sig.list.length} ${sig.sharp ? "♯" : "♭"} <small>${sig.list.map(nm).join(" ")}</small>` : "Aucune altération";
  const rows = [["Formule", formula(sc)], ["Armure", sigTxt + (sc.noSig || sc.id === "major" || sc.id === "pmaj" ? "" : ` <small>comme ${nm(D.P)} majeur</small>`)]];
  if (D.arp) rows.push(["Arpège", `${arpDegs(sc).map((d) => d.l).join(" ")} <small>accord de tonique</small>`]);
  if (D.accid.length) rows.push(["Altérations accidentelles", D.accid.map(nm).join(" ")]);
  const notes = [accompNote()];
  const handTxt = D.both ? "des deux mains" : `de la main ${S.hand === "right" ? "droite" : "gauche"}`;
  if (D.arp) notes.push("Pas de doigté affiché pour les arpèges : il dépend de la tonalité et des méthodes. À voir avec ton prof.");
  else if (D.hasF) notes.push(`Doigtés ${handTxt} selon la convention usuelle${sc.fing === "chrom" ? " (3 sur les noires, 1 sur les blanches, 2 sur Fa et Do à la MD, sur Mi et Si à la MG)" : ""}, à confronter à ta méthode ou à ton prof.`);
  else if (sc.fing) notes.push(`Pas de doigté affiché pour cette tonalité : la convention n'est pas vérifiée ici.`);
  if (sc.id === "mminor") notes.push("En descente, retour à la mineure naturelle (usage classique).");
  notes.push("Le point sous une tonique résume tes essais en quiz pour cet exercice : orange essayée, bleu sans erreur, vert sans erreur avec 90 % de notes en place. Après un essai en rythme propre, l'application propose de monter le tempo de 4 bpm.");
  notes.push("Avec un clavier MIDI, l'essai mesure aussi la vélocité (régularité de la frappe) et le lié : le blanc ou le chevauchement entre le relâchement d'une note et l'attaque de la suivante.");
  const nEx = Object.keys(STATS).length;
  setHTML(box, `<div class="about">
    <div><p class="lead"><b>${sc.name}.</b> ${sc.desc}</p>
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl></div>
    <div>${notes.map((n) => `<p class="foot">${n}</p>`).join("")}
      <p class="foot"><kbd>Espace</kbd> lecture ou pause (en quiz : essai en rythme) quand aucun bouton n'a le focus. Sur le clavier affiché : <kbd>Tab</kbd> pour l'atteindre, flèches pour se déplacer, <kbd>Entrée</kbd> ou <kbd>Espace</kbd> pour jouer. À la souris il faut la bonne octave ; au clavier d'ordinateur, la bonne note suffit ; en MIDI, une autre octave est acceptée. T = ton, ½ = demi-ton, T½ = ton et demi.</p>
      <div class="io"><p class="foot"><b>Progression</b> : ${nEx} exercice${nEx > 1 ? "s" : ""} enregistré${nEx > 1 ? "s" : ""} dans ce navigateur, et nulle part ailleurs. Pour la sauvegarder ou la transférer sur un autre appareil :</p>
        <div class="chips"><button type="button" class="pill" data-act="export" data-fid="export">Exporter (JSON)</button><button type="button" class="pill" data-act="import" data-fid="import">Importer…</button></div>
        ${IO.msg ? `<p class="foot">${esc(IO.msg)}</p>` : ""}</div></div>
  </div>`);
}

/* Portée : clé de sol pour la MD, clé de fa pour la MG ; grand-portée quand les deux mains jouent. */
export const dpos = (n) => (Math.round((n.midi - n.sp.a - NAT[n.sp.L]) / 12) - 1) * 7 + n.sp.L; // position diatonique
export function staffBlock(notes, treble, x0, dx, W) {
  const bottom = treble ? 30 : 18; // position diatonique de la ligne du bas (Mi4 / Sol2)
  const pos = notes.map(dpos), hiP = Math.max(bottom + 8, ...pos), loP = Math.min(bottom, ...pos);
  const top = 22 + (hiP - bottom - 8) * 5, y = (p) => top + (bottom + 8 - p) * 5;
  const H = y(loP) + 26;
  const sigOrder = D.sig.sharp ? SHARP_ORDER : FLAT_ORDER;
  const ink = 'style="fill:var(--fg)"', line = 'style="stroke:var(--line)"';
  let s = "";
  for (let k = 0; k < 5; k++) s += `<line x1="0" x2="${W}" y1="${y(bottom + 2 * k)}" y2="${y(bottom + 2 * k)}" ${line} stroke-width="1"/>`;
  s += treble
    ? `<text x="8" y="${y(bottom + 2) + 9}" font-family="MusicStaff" font-size="44" ${ink}>𝄞</text>`
    : `<text x="8" y="${y(bottom + 6) + 11}" font-family="MusicStaff" font-size="38" ${ink}>𝄢</text>`;
  D.sig.list.forEach((a, k) => {
    const idx = sigOrder.indexOf(a.L), p0 = (D.sig.sharp ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31])[idx] - (treble ? 0 : 14);
    s += `<text x="${44 + k * 11}" y="${y(p0) + (D.sig.sharp ? 2 : 4)}" font-family="MusicStaff" font-size="17" ${ink}>${accStr(a.a)}</text>`;
  });
  notes.forEach((n, i) => {
    const x = x0 + i * dx + dx / 2, p = pos[i], yy = y(p), cur = i === S.step;
    for (let q = bottom - 2; q >= p; q -= 2) s += `<line x1="${x - 10}" x2="${x + 10}" y1="${y(q)}" y2="${y(q)}" ${line}/>`;
    for (let q = bottom + 10; q <= p; q += 2) s += `<line x1="${x - 10}" x2="${x + 10}" y1="${y(q)}" y2="${y(q)}" ${line}/>`;
    if (n.sp.a !== D.sig.sig[n.sp.L]) s += `<text x="${x - 19}" y="${yy + (n.sp.a > 0 ? 2 : 4)}" font-family="MusicStaff" font-size="16" ${ink}>${n.sp.a === 0 ? "♮" : accStr(n.sp.a)}</text>`;
    s += `<ellipse cx="${x}" cy="${yy}" rx="${cur ? 7.5 : 6.2}" ry="${cur ? 5.4 : 4.5}" transform="rotate(-20 ${x} ${yy})" fill="${COL[n.c]}" stroke="${cur ? "#fff" : "rgba(0,0,0,.25)"}" stroke-width="${cur ? 2 : 1}" style="opacity:${S.step < 0 || i <= S.step ? 1 : 0.5};transition:opacity .3s"/>`;
  });
  return { s, H, top: y(bottom + 8), bot: y(bottom) };
}
export function renderStaff() {
  const box = $("#staff");
  if (!box) return;
  box.hidden = S.panel !== "staff";
  if (box.hidden) return;
  const x0 = 54 + D.sig.list.length * 11, dx = 30, W = x0 + D.seq.length * dx + 10;
  const blocks = D.both ? [[D.seq, true], [D.seq.map((n) => n.lh), false]] : [[D.seq, D.mainHand === "right"]];
  let s = "", yOff = 0, first = null, lastLine = 0;
  for (const [notes, treble] of blocks) {
    const b = staffBlock(notes, treble, x0, dx, W);
    s += `<g transform="translate(0 ${yOff})">${b.s}</g>`;
    if (first == null) first = yOff + b.top;
    lastLine = yOff + b.bot; yOff += b.H;
  }
  if (D.both) s = `<line x1="1" x2="1" y1="${first}" y2="${lastLine}" style="stroke:var(--line)" stroke-width="2"/>` + s;
  const lbl = D.both ? "Gamme sur grand-portée, clés de sol et de fa" : `Gamme sur portée, ${D.mainHand === "right" ? "clé de sol" : "clé de fa"}`;
  setHTML(box, `<svg width="${W}" height="${yOff}" viewBox="0 0 ${W} ${yOff}" role="img" aria-label="${lbl}">${s}</svg>`);
}

export let lastPhase = null;
export function renderStepAll() {
  const ph = phaseBounds().en;
  if (ph !== lastPhase && D.sc.down && D.chordsOk) { renderRight(); syncThumbs(); } // mineure mélodique : accords de la descente
  lastPhase = ph;
  renderHead(); renderKeyboard(); renderControls(); renderQuizBar(); renderAnatomy(); renderStaff(); renderStage(Q.done);
}
export function renderAll() {
  renderTop(); buildKeyboard(); renderLeft(); renderRight(); renderSwitches(); renderPanel();
  lastPhase = phaseBounds().en; renderStepAll(); syncThumbs();
}

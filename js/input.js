// Entrées : clavier d'ordinateur, MIDI, raccourcis.
import { ensureAudio } from "./audio.js";
import { CAL, calTap } from "./calib.js";
import { renderKeyboard } from "./keyboard.js";
import { pause, play } from "./player.js";
import { Q, press, release, resetQuiz, startRhythm } from "./quiz.js";
import { D, S } from "./state.js";
import { STAGE, keepAwake, setStage } from "./stage.js";
import { renderInputs, renderStepAll } from "./ui.js";
import { clamp } from "./util.js";

/* ---------- Entrées : clavier d'ordinateur et MIDI ---------- */
// Positions physiques (event.code), indépendantes de la disposition. Les touches à droite de « ' » changent
// d'emplacement entre claviers ISO et ANSI : elles ne sont pas utilisées.
export const PCMAP = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
  KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17 };
// Étiquettes : QWERTY par défaut, devinées d'après la langue, puis remplacées par la disposition réelle
// (API Keyboard sur Chrome/Edge, sinon apprise à la première frappe de chaque touche).
export const KEYLBL = {};
for (const c of [...Object.keys(PCMAP), "KeyZ", "KeyX"]) KEYLBL[c] = c.startsWith("Key") ? c.slice(3) : c === "Semicolon" ? ";" : "'";
(function guessLayout() {
  const l = (navigator.language || "").toLowerCase();
  if (/^fr(-(fr|be|lu|mc))?$/.test(l)) Object.assign(KEYLBL, { KeyA: "Q", KeyW: "Z", KeyZ: "W", Semicolon: "M", Quote: "Ù" });
  else if (l === "fr-ch") Object.assign(KEYLBL, { KeyY: "Z", KeyZ: "Y", Semicolon: "É", Quote: "À" });
  else if (/^de(-|$)/.test(l)) Object.assign(KEYLBL, { KeyY: "Z", KeyZ: "Y", Semicolon: "Ö", Quote: "Ä" });
})();
export let pcShift = 0;
export const pcBase = () => clamp(12 * Math.floor(D.sMin / 12) + 12 * pcShift, 24, 96);
export function pcLetters() { const b = pcBase(), m = new Map(); for (const c in PCMAP) m.set(b + PCMAP[c], KEYLBL[c]); return m; }
export const MIDI = { status: "", ok: false };
export async function connectMidi() {
  ensureAudio(); // le clic sert de geste utilisateur : l'audio pourra jouer sur les notes MIDI
  if (!navigator.requestMIDIAccess) { MIDI.status = "Web MIDI indisponible dans ce navigateur (Chrome ou Edge requis ; pas Safari)."; renderInputs(); return; }
  MIDI.status = "Demande d'autorisation…"; renderInputs();
  try {
    const acc = await navigator.requestMIDIAccess(); // sans sysex : moindre privilège
    const bind = () => {
      const names = [];
      acc.inputs.forEach((inp) => { inp.onmidimessage = onMidi; names.push(inp.name || "appareil sans nom"); });
      MIDI.ok = names.length > 0;
      MIDI.status = names.length ? "MIDI : " + names.join(", ") : "MIDI autorisé, aucun appareil détecté. Branche-le : il sera pris en compte.";
      renderInputs();
    };
    acc.onstatechange = bind; bind();
  } catch (e) { MIDI.status = "Accès MIDI refusé (" + (e.name || "erreur") + ")."; MIDI.ok = false; renderInputs(); }
}
// Note-on : frappe (avec sa vélocité) ; note-off, ou note-on de vélocité nulle : relâchement (legato).
// Pédale de sustain (contrôleur 64) : relance un essai sans lâcher le clavier. Hystérésis (enfoncée à 64,
// relevée sous 40) : une demi-pédale qui oscille autour du seuil ne déclenche pas plusieurs fois.
let pedalDown = false;
export function pedalAction() {
  if (S.mode === "listen") return S.playing ? pause() : play();
  startRhythm(); // en quiz : (re)lance un essai en rythme, même s'il y en a un en cours
}
export function onMidi(ev) {
  const [st, n, v] = ev.data, cmd = st & 0xf0;
  if (cmd === 0xb0 && n === 64) {
    if (v >= 64 && !pedalDown) { pedalDown = true; if (S.pedal && !CAL.active) { keepAwake(); pedalAction(); } }
    else if (v < 40) pedalDown = false;
    return;
  }
  if (cmd === 0x90 && v > 0) keepAwake();
  if (cmd === 0x90 && v > 0) { if (CAL.active) calTap(ev.timeStamp); else press(n, "midi", ev.timeStamp, v); }
  else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) release(n, ev.timeStamp);
}
export function mainAction() {
  if (S.mode === "listen") return S.playing ? pause() : play();
  if (Q.rhythm && !Q.done) { resetQuiz(); S.step = -1; renderStepAll(); } else startRhythm();
}
export const typing = (t) => t && ((t.tagName === "INPUT" && t.type !== "range") || t.tagName === "TEXTAREA" || t.isContentEditable);
// Éléments qui gèrent eux-mêmes la touche Espace : on ne la leur vole pas (accessibilité clavier).
export const OWN_SPACE = 'button,a[href],select,summary,[role="button"],[role="switch"],[role="tab"],[role="checkbox"]';
function onKeyDown(e) {
  const tgt = e.target instanceof Element ? e.target : null;
  if (e.key === "Escape" && STAGE.on && !document.querySelector("dialog[open]")) { e.preventDefault(); setStage(false); return; }
  if (CAL.active) { // calibration : toute touche est une frappe, sauf Échap qui ferme la fenêtre
    if (e.key !== "Escape" && e.key !== "Tab") { e.preventDefault(); if (!e.repeat) calTap(e.timeStamp); }
    return;
  }
  if (e.code === "Space") {
    if (typing(tgt) || tgt?.closest(OWN_SPACE)) return;
    e.preventDefault(); // évite le défilement de la page
    if (!e.repeat) mainAction();
    return;
  }
  if (!S.pckeys || e.ctrlKey || e.metaKey || e.altKey || typing(tgt)) return;
  // apprentissage de la disposition réelle : le caractère produit par cette position physique
  if (!e.shiftKey && e.code in KEYLBL && e.key.length === 1) {
    const u = e.key.toUpperCase();
    if (KEYLBL[e.code] !== u) { KEYLBL[e.code] = u; renderInputs(); renderKeyboard(); }
  }
  if (e.code === "KeyZ" || e.code === "KeyX") {
    e.preventDefault(); if (e.repeat) return;
    pcShift = clamp(pcShift + (e.code === "KeyZ" ? -1 : 1), -3, 3); renderKeyboard(); renderInputs(); return;
  }
  if (e.code in PCMAP) { e.preventDefault(); if (!e.repeat) press(pcBase() + PCMAP[e.code], "pc", e.timeStamp); }
}
export function initInput() {
  window.addEventListener("keydown", onKeyDown, true);
  try {
    navigator.keyboard?.getLayoutMap?.().then((map) => {
      for (const c in KEYLBL) { const v = map.get(c); if (v && v.trim()) KEYLBL[c] = v.toUpperCase(); }
      renderInputs(); renderKeyboard();
    }).catch(() => {});
  } catch {}
}

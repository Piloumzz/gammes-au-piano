// Point d'entrée : événements délégués, redimensionnement, démarrage.
import { ensureAudio, evTime, playChord } from "./audio.js";
import { $, isMobile } from "./dom.js";
import { MIDI, connectMidi, initInput, mainAction, onMidi } from "./input.js";
import { KB, buildKeyboard, renderKeyboard } from "./keyboard.js";
import { play, stopPlayback } from "./player.js";
import { initPwa, install, toggleFullscreen } from "./pwa.js";
import { Q, press, randomTonic, resetQuiz } from "./quiz.js";
import { D, S, derive, nm, phaseBounds } from "./state.js";
import { SCALES, arpDegs, stepNotes } from "./theory.js";
import { THUMB, initControls, placeTransport, renderAll, renderInputs, renderLeft, renderRight, renderStepAll, syncThumbs, update } from "./ui.js";

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-set],[data-toggle],[data-act],[data-fold]");
  if (!t || t.disabled) return;
  if (t.dataset.set) return update({ [t.dataset.set]: JSON.parse(t.dataset.val) });
  if (t.dataset.toggle) return update({ [t.dataset.toggle]: !S[t.dataset.toggle] });
  if (t.dataset.fold) { const k = t.dataset.fold; return update({ fold: { ...S.fold, [k]: !S.fold[k] } }); }
  const act = t.dataset.act;
  if (act === "main") mainAction();
  else if (act === "restart") {
    if (S.mode === "quiz") { stopPlayback(); resetQuiz(); S.step = -1; renderStepAll(); }
    else { stopPlayback(); S.step = -1; play(); }
  } else if (act === "random") randomTonic();
  else if (act === "midi") connectMidi();
  else if (act === "install") install();
  else if (act === "fullscreen") toggleFullscreen();
  else if (act === "closeHelp") t.closest("dialog")?.close();
  else if (act === "chord") {
    const idx = +t.dataset.idx, set = phaseBounds().en === "down" ? D.Y : D.K, ch = set[idx];
    ensureAudio();
    update({ acc: "free", freeIdx: idx });
    if (S.sound && ch && D.previews[ch.id]) playChord(D.previews[ch.id], 2);
  }
});
let rz, wasMobile = isMobile();
window.addEventListener("resize", () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    if (isMobile() !== wasMobile) { wasMobile = isMobile(); placeTransport(); renderLeft(); renderRight(); }
    for (const k in THUMB) delete THUMB[k];
    syncThumbs();
    const n = $(".kb-wrap").clientWidth < 700;
    if (n !== KB.narrow) { KB.lo = null; buildKeyboard(); renderKeyboard(); }
  }, 150);
});

initInput(); initControls(); derive(); renderAll(); initPwa();
// Point d'accès pour les tests automatisés, exposé uniquement sous un navigateur piloté (WebDriver, Playwright).
if (navigator.webdriver) window.__app = Object.freeze({ get S() { return S; }, get D() { return D; }, get Q() { return Q; }, get MIDI() { return MIDI; }, SCALES,
  update, press, onMidi, stepNotes, nm, renderInputs, evTime, ensureAudio, arpDegs });

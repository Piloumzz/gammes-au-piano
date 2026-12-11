// Point d'entrée : événements délégués, redimensionnement, démarrage.
import { click, ensureAudio, evTime, playChord, sampleCount, tone } from "./audio.js";
import { chooseBackup, exportBackup, importBackup } from "./backup.js";
import { CAL, applyCalibration, calTap, finishCalibration, initCalibration, openCalibration, renderCal, startCalibration, stopCalibration } from "./calib.js";
import { $, isMobile } from "./dom.js";
import { MIDI, connectMidi, initInput, mainAction, onMidi } from "./input.js";
import { STAGE, initStage, setStage, wakeActive } from "./stage.js";
import { KB, buildKeyboard, renderKeyboard } from "./keyboard.js";
import { play, stopPlayback } from "./player.js";
import { initPwa, install, toggleFullscreen } from "./pwa.js";
import { Q, press, randomTonic, resetQuiz, startRhythm } from "./quiz.js";
import { D, S, STATS, derive, nm, phaseBounds } from "./state.js";
import { SCALES, arpDegs, stepNotes } from "./theory.js";
import { THUMB, applyVolumes, initControls, placeTransport, renderAll, renderInputs, renderLeft, renderRight, renderStepAll, syncThumbs, update } from "./ui.js";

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
  else if (act === "stage") setStage(!STAGE.on);
  else if (act === "closeDialog") t.closest("dialog")?.close();
  else if (act === "tempoUp") { update({ bpm: Math.min(200, S.bpm + 4) }); startRhythm(); }
  else if (act === "calib") openCalibration();
  else if (act === "calStart") startCalibration();
  else if (act === "calStop") { stopCalibration(); renderCal(); }
  else if (act === "calApply") applyCalibration();
  else if (act === "calReset") { update({ latency: 0 }); renderCal(); }
  else if (act === "export") exportBackup();
  else if (act === "import") chooseBackup();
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

// Volumes : le curseur met à jour sa valeur sans redessiner la carte (le glisser n'est pas interrompu) ;
// au relâchement, un exemple sonore sur le bus concerné.
document.addEventListener("input", (e) => {
  const t = e.target.closest?.("[data-vol]"); if (!t) return;
  const v = Number(t.value);
  t.style.setProperty("--p", v + "%"); t.nextElementSibling.textContent = v;
  update({ [t.dataset.vol]: v });
});
document.addEventListener("change", (e) => {
  const k = e.target.closest?.("[data-vol]")?.dataset.vol; if (!k) return;
  const c = ensureAudio(); if (!c) return;
  if (k === "volMetro") click(c.currentTime + 0.02, true);
  else if (k === "volPiano") tone(60, 0.6, 0.8);
  else if (D.tonicV) playChord(D.tonicV, 0.8);
  renderRight();
});
// Mode pupitre : la largeur du clavier change sans redimensionnement de fenêtre, on le reconstruit.
STAGE.onChange = () => { KB.lo = null; buildKeyboard(); renderKeyboard(); renderStepAll(); syncThumbs(); };
$("#importFile").addEventListener("change", (e) => { importBackup(e.target.files[0]); e.target.value = ""; });
initInput(); initCalibration(); initStage(); initControls(); derive(); applyVolumes(); renderAll(); initPwa();
// Point d'accès pour les tests automatisés, exposé uniquement sous un navigateur piloté (WebDriver, Playwright).
if (navigator.webdriver) window.__app = Object.freeze({ get S() { return S; }, get D() { return D; }, get Q() { return Q; }, get MIDI() { return MIDI; },
  get STATS() { return STATS; }, CAL, calTap, finishCalibration, SCALES,
  update, press, onMidi, stepNotes, nm, renderInputs, evTime, ensureAudio, arpDegs, sampleCount, STAGE, setStage, wakeActive });

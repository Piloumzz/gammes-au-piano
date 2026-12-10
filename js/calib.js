// Calibration de la latence : on tape en même temps que des clics ; la médiane des écarts devient le décalage
// soustrait des mesures du quiz. Elle absorbe la latence d'entrée (clavier, MIDI, Bluetooth) mais aussi la tendance
// personnelle à anticiper ou à suivre le clic : à refaire en changeant de matériel.
import { calibration } from "./analysis.js";
import { click, ensureAudio, evTime } from "./audio.js";
import { $ } from "./dom.js";
import { S } from "./state.js";
import { update } from "./ui.js";

const BPM = 90, COUNT = 4, BEATS = 12;
export const CAL = { active: false, t0: 0, beat: 0, devs: [], result: undefined, timer: 0 };

export function openCalibration() {
  CAL.result = undefined;
  renderCal();
  $("#calib").showModal();
}
export function startCalibration() {
  const c = ensureAudio(); if (!c) return;
  const beat = 60 / BPM, t0 = c.currentTime + 0.25 + COUNT * beat;
  for (let k = -COUNT; k < BEATS; k++) click(t0 + k * beat, k % 4 === 0);
  Object.assign(CAL, { active: true, t0, beat, devs: Array(BEATS).fill(null), result: undefined });
  clearTimeout(CAL.timer);
  CAL.timer = setTimeout(finishCalibration, (t0 - c.currentTime + BEATS * beat + 0.3) * 1000);
  renderCal();
  $("#calTap")?.focus();
}
// Une frappe (touche, note MIDI, pointeur) : rattachée au clic le plus proche, la dernière compte.
export function calTap(ts) {
  if (!CAL.active) return;
  const t = evTime(ts), k = Math.round((t - CAL.t0) / CAL.beat);
  if (k < 0 || k >= BEATS) return;
  const d = t - (CAL.t0 + k * CAL.beat);
  if (Math.abs(d) < 0.4 * CAL.beat) { CAL.devs[k] = d; renderDots(); }
}
export function stopCalibration() { CAL.active = false; clearTimeout(CAL.timer); }
export function finishCalibration() {
  CAL.active = false;
  CAL.result = calibration(CAL.devs.filter((d) => d != null));
  renderCal();
}
export function applyCalibration() {
  if (CAL.result) update({ latency: Math.max(-300, Math.min(300, CAL.result.ms)) });
  $("#calib").close();
}

const fmt = (ms) => `${ms > 0 ? "+" : ""}${ms} ms`;
function renderDots() {
  const box = $("#calDots"); if (!box) return;
  box.innerHTML = CAL.devs.map((d) => `<i class="${d == null ? "" : "on"}"></i>`).join("");
  box.setAttribute("aria-label", `${CAL.devs.filter((d) => d != null).length} frappes sur ${BEATS}`);
}
export function renderCal() {
  const body = $("#calibBody"), act = $("#calibActions");
  const cur = `<p>Décalage actuellement soustrait des mesures : <b>${fmt(S.latency)}</b>.</p>`;
  const btn = (a, label, cls = "pill") => `<button type="button" class="${cls}" data-act="${a}">${label}</button>`;
  if (CAL.active) {
    body.innerHTML = `<p>Tape en même temps que les clics, après les quatre clics du décompte : avec le clavier d'ordinateur,
      ton clavier MIDI ou le bouton ci-dessous.</p>
      <button type="button" class="tap-pad" id="calTap">Taper ici</button>
      <div class="cal-dots" id="calDots" role="img"></div>`;
    act.innerHTML = btn("calStop", "Annuler");
    renderDots();
    return;
  }
  const r = CAL.result;
  let res = "";
  if (r) res = `<p>Résultat : tes frappes arrivent <b>${fmt(r.ms)}</b> par rapport au clic (médiane de ${r.n} frappes, dispersion ±${r.spread} ms).</p>`
    + (r.spread > 40 ? `<p><b>Frappes très dispersées</b> : recommence pour une mesure fiable.</p>` : "");
  else if (r === null) res = `<p><b>Trop peu de frappes retenues</b> (5 au minimum, à moins de 260 ms d'un clic). Recommence.</p>`;
  body.innerHTML = (res || `<p>Le quiz en rythme compare chaque note au temps. Un clavier Bluetooth ou MIDI, ou un ordinateur lent,
      ajoute un retard qui fausse cette mesure. La calibration le mesure : 12 clics à ${BPM} bpm, tu tapes avec.</p>
      <p>Elle mesure aussi ta propre tendance à anticiper le clic : une fois soustraite, le quiz ne te la signalera plus.</p>`) + cur;
  act.innerHTML = (S.latency ? btn("calReset", "Remettre à 0") : "") + btn("closeDialog", "Fermer")
    + (r ? btn("calStart", "Recommencer") + btn("calApply", `Appliquer ${fmt(r.ms)}`, "pill install") : btn("calStart", "Commencer", "pill install"));
}
export function initCalibration() {
  const dlg = $("#calib");
  dlg.addEventListener("close", stopCalibration);
  // pointerdown plutôt que click : l'horodatage colle au geste, sans attendre le relâchement
  dlg.addEventListener("pointerdown", (e) => { if (e.target.closest("#calTap")) { e.preventDefault(); calTap(e.timeStamp); } });
}

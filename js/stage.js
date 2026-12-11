// Jouer à l'instrument : mode pupitre (lisible à distance), retour en direct pendant l'essai,
// flash de fausse note, écran maintenu allumé.
import { $, restart } from "./dom.js";
import { D, S, nm } from "./state.js";
import { esc } from "./util.js";

/* ---------- Mode pupitre ----------
   L'écran est posé sur le pupitre, à 60-80 cm, les deux mains sur le clavier : on n'affiche que la note à jouer,
   son doigté, l'avancement et le clavier, en très gros. Les réglages sont masqués (classe body.stage). */
export const STAGE = { on: false, fsByUs: false, onChange: null };
export function setStage(on) {
  if (on === STAGE.on) return;
  STAGE.on = on;
  document.body.classList.toggle("stage", on);
  if (on && document.fullscreenEnabled && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).then(() => { STAGE.fsByUs = true; }).catch(() => {});
  } else if (!on && STAGE.fsByUs && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (!on) STAGE.fsByUs = false;
  if (on) keepAwake();
  STAGE.onChange?.();
  (on ? $("#stageExit") : $('[data-act="stage"]'))?.focus();
}
// done : essai de quiz terminé (passé en paramètre pour éviter une dépendance vers quiz.js)
export function renderStage(done) {
  const box = $("#stage"); if (!box) return;
  box.hidden = !STAGE.on;
  if (!STAGE.on) return;
  const quiz = S.mode === "quiz", i = quiz ? S.step + 1 : Math.max(0, S.step), n = D.seq[Math.min(i, D.last)];
  let lbl, note, sub = "";
  if (quiz && done) { lbl = "Terminé"; note = "✓"; sub = S.pedal ? "Pédale ou tonique : on recommence" : "Rejoue la tonique pour recommencer"; }
  else if (quiz && !S.help) { lbl = "Prochaine"; note = "?"; }
  else {
    lbl = quiz ? "Prochaine" : S.playing ? "En cours" : "Départ";
    note = nm(n.sp);
    const parts = [];
    if (n.lh && nm(n.lh.sp) !== note) parts.push(`MD ${note} · MG ${nm(n.lh.sp)}`); // mouvement contraire
    const f = [n.f != null ? `${D.both ? "MD " : ""}doigt ${n.f}` : "", n.lh && n.lh.f != null ? `MG doigt ${n.lh.f}` : ""].filter(Boolean);
    if (f.length) parts.push(f.join(" · "));
    sub = parts.join(" — ");
  }
  const step = `${Math.min(i + 1, D.seq.length)} / ${D.seq.length}`;
  const html = `<div class="st-next"><span class="st-lbl">${lbl}</span><b class="st-note">${esc(note)}</b><span class="st-sub">${esc(sub)}</span></div>
    <div class="st-side"><span class="st-step">${step}</span><span class="live" id="stLive"></span></div>`;
  // le retour en direct est écrit à part : on ne l'écrase pas à chaque rendu
  const keep = $("#stLive"); const live = keep ? [keep.className, keep.textContent] : null;
  if (box._h !== html) {
    box._h = html; box.innerHTML = html;
    if (live) { const e = $("#stLive"); e.className = live[0]; e.textContent = live[1]; }
  }
}

/* ---------- Retour en direct ----------
   Pendant un essai en rythme : chaque note affiche tout de suite « dans le temps », « en avance » ou « en retard ».
   dev en secondes (déjà corrigé de la latence), tol en secondes ; dev null efface. */
export function showLive(dev, tol) {
  let cls = "live", txt = "";
  if (dev != null) {
    const ms = Math.round(Math.abs(dev) * 1000);
    if (Math.abs(dev) <= tol) { cls += " ok"; txt = `✓ dans le temps`; }
    else if (dev < 0) { cls += " early"; txt = `← en avance ${ms} ms`; }
    else { cls += " late"; txt = `en retard ${ms} ms →`; }
  }
  document.querySelectorAll(".live").forEach((e) => { e.className = cls; e.textContent = txt; if (txt) restart(e, "bump"); });
}
// Fausse note : flash rouge sur tout le bord de l'écran, visible du coin de l'œil.
export function showMiss() {
  // classe retirée par minuterie et non par fin d'animation : visible aussi avec « réduire les animations »
  const fx = $("#missFx"); if (fx) { restart(fx, "on"); clearTimeout(fx._t); fx._t = setTimeout(() => fx.classList.remove("on"), 450); }
  document.querySelectorAll(".live").forEach((e) => { e.className = "live miss"; e.textContent = "✗ fausse note"; });
}

/* ---------- Écran allumé ----------
   API Screen Wake Lock : demandée après un geste (exigence des navigateurs), relâchée d'office quand l'onglet
   est masqué, redemandée au retour. Sans prise en charge, rien ne se passe. */
let lock = null, pending = false, wanted = false;
export const wakeSupported = () => "wakeLock" in navigator;
export async function keepAwake() {
  wanted = true;
  if (!S.wake || lock || pending || !wakeSupported() || document.visibilityState !== "visible") return;
  pending = true;
  try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); }
  catch { /* refusé (économie d'énergie, page non visible) : sans conséquence */ }
  finally { pending = false; }
}
export const wakeActive = () => !!lock;
export function syncWake() {
  if (!S.wake && lock) { lock.release().catch(() => {}); lock = null; }
  else if (S.wake && wanted) keepAwake();
}
export function initStage() {
  for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, keepAwake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wanted) keepAwake(); });
  // Échap quitte le plein écran (géré par le navigateur, sans keydown) : on sort aussi du pupitre.
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && STAGE.on && STAGE.fsByUs) setStage(false); });
}

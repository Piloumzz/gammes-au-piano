// Application installable (PWA) et plein écran.
import { $, put } from "./dom.js";
import { ICON } from "./ui.js";

/* ---------- Application installable (PWA) et plein écran ---------- */
// L'installation exige une page servie en https (ou localhost) avec manifeste et service worker :
// ouverte depuis un fichier local, la page reste utilisable mais ne peut pas s'installer.
export const APP = { prompt: null, installed: false };
export const STANDALONE_MQ = matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
export const isStandalone = () => STANDALONE_MQ.matches || navigator.standalone === true;
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export function initPwa() {
  if ("serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});
  // Chrome et Edge annoncent que la page est installable : on garde l'événement pour le déclencher depuis notre bouton.
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); APP.prompt = e; renderAppBtns(); });
  window.addEventListener("appinstalled", () => { APP.prompt = null; APP.installed = true; renderAppBtns(); });
  STANDALONE_MQ.addEventListener?.("change", renderAppBtns);
  document.addEventListener("fullscreenchange", renderAppBtns);
  renderAppBtns();
}
export async function install() {
  if (APP.prompt) {
    const ev = APP.prompt; APP.prompt = null;
    ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome === "accepted") APP.installed = true;
    renderAppBtns(); return;
  }
  // Pas d'invite disponible (Safari, Firefox, fichier local, invite déjà refusée) : on explique comment faire.
  const ua = navigator.userAgent, ff = /Firefox\//.test(ua) && !/Android/.test(ua);
  let html;
  if (location.protocol === "file:") html = `<p>La page est ouverte depuis un <b>fichier</b> : les navigateurs n'autorisent l'installation que pour une page publiée en <b>https</b>.</p>
    <p>Publie le projet (par exemple avec GitHub Pages), ouvre son adresse dans <b>Chrome</b> ou <b>Edge</b>, puis reviens sur ce bouton.</p>`;
  else if (isIOS()) html = `<p>Sur iPhone et iPad, dans <b>Safari</b> : bouton <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>.</p>
    <p>L'application s'ouvrira ensuite en plein écran, sans barre d'adresse.</p>`;
  else if (ff) html = `<p><b>Firefox</b> sur ordinateur ne sait pas installer les applications web. Ouvre cette page dans <b>Chrome</b> ou <b>Edge</b>.</p>
    <p>En attendant, le bouton plein écran donne le même confort d'affichage.</p>`;
  else html = `<p>Dans <b>Chrome</b> ou <b>Edge</b> : clique sur l'icône d'installation à droite de la barre d'adresse, ou ouvre le menu <b>⋮</b> et cherche <b>Installer</b>.</p>
    <p>Si l'option n'apparaît pas, l'application est peut-être déjà installée, ou l'invite a été refusée récemment.</p>`;
  $("#installBody").innerHTML = html;
  $("#installHelp").showModal();
}
export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
}
export function renderAppBtns() {
  const box = $("#appBtns"); if (!box) return;
  const showInstall = !isStandalone() && !APP.installed, fs = !!document.fullscreenElement;
  const fsLabel = fs ? "Quitter le plein écran" : "Plein écran";
  const stage = `<button type="button" class="pill" data-act="stage" data-fid="stage" title="Mode pupitre : affichage en grand, lisible depuis le clavier">${ICON.stage}<span>Pupitre</span></button>`;
  put(box, stage + (showInstall ? `<button type="button" class="pill install" data-act="install" data-fid="install" title="Installer Gammes au piano comme une application">${ICON.install}<span>Installer</span></button>` : "")
    + (document.fullscreenEnabled ? `<button type="button" class="pill square" data-act="fullscreen" data-fid="fs" aria-label="${fsLabel}" title="${fsLabel} (Échap pour sortir)">${fs ? ICON.fsExit : ICON.fs}</button>` : ""));
}

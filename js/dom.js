// Accès au DOM et aides de rendu partagées.
export const $ = (s) => document.querySelector(s);
export const MOBILE_MQ = matchMedia("(max-width:699px), (max-height:500px)") // téléphone, à la verticale comme à l'horizontale;
export const isMobile = () => MOBILE_MQ.matches;
export function restart(e, cls) { e.classList.remove(cls); void e.getBoundingClientRect(); e.classList.add(cls); }
export function put(node, html) {
  const fid = node.contains(document.activeElement) ? document.activeElement.dataset.fid : null;
  node.innerHTML = html;
  if (fid) node.querySelector(`[data-fid="${CSS.escape(fid)}"]`)?.focus();
}
export function setHTML(node, html) { if (node._h !== html) { node._h = html; node.innerHTML = html; } }

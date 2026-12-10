// Utilitaires purs, sans DOM (testés sous Node).
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Échappement HTML : obligatoire pour toute chaîne d'origine externe (noms de périphériques MIDI, messages d'erreur).
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

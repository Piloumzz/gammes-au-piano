// Export et import de la progression : un fichier JSON local, aucun serveur. Validation dans settings.js.
import { $ } from "./dom.js";
import { MAX_BACKUP_BYTES, makeBackup, parseBackup } from "./settings.js";
import { S, STATS, persistedSettings, replaceStats } from "./state.js";
import { renderDesc, renderLeft, update } from "./ui.js";

export const IO = { msg: "" };
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;

export function exportBackup() {
  const url = URL.createObjectURL(new Blob([makeBackup(persistedSettings(), STATS)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = `gammes-au-piano-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  IO.msg = `Progression exportée : ${plural(Object.keys(STATS).length, "exercice")}.`;
  renderDesc();
}

export function chooseBackup() { $("#importFile").click(); }

export async function importBackup(file) {
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error("Fichier trop volumineux (512 Ko au plus).");
    const data = parseBackup(await file.text());
    const n = Object.keys(data.stats).length, cur = Object.keys(STATS).length;
    if (!confirm(`Remplacer ta progression actuelle (${plural(cur, "exercice")}) par celle du fichier (${plural(n, "exercice")}) ? Les réglages du fichier seront aussi repris.`)) {
      IO.msg = "Import annulé : rien n'a changé.";
      return renderDesc();
    }
    replaceStats(data.stats);
    IO.msg = `Progression importée : ${plural(n, "exercice")}` + (data.rejected ? `, ${plural(data.rejected, "entrée invalide")} ignorée${data.rejected > 1 ? "s" : ""}.` : ".");
    if (data.settings) update({ ...data.settings, panel: S.panel }); // le panneau reste ouvert pour lire le message
    renderLeft(); renderDesc();
  } catch (e) {
    IO.msg = e instanceof Error ? e.message : "Import impossible.";
    renderDesc();
  }
}

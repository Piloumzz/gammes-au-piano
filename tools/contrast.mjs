// Outil de mesure (hors tests) : npm run contrast
// Contraste mesuré : couleur calculée du texte contre le pixel de fond voisin (fond en verre : axe ne sait pas le calculer).
import { chromium } from "playwright";
import { startServer } from "../tests/helpers.js";
const SEL = [
  [".group h3", "fg2 titres de groupe"], [".seg button[aria-pressed=false]", "fg2 segment inactif"], [".legend span", "fg2 légende"],
  [".keys span", "fg2 aide clavier"], [".tempo-box label", "fg2 Tempo"], [".notes span:not(.on)", "fg2 notes en-tête"],
  [".list button[aria-pressed=true] .nm", "accent gamme choisie"], [".anat .fg", "accent doigtés"], ["#hTitle span", "fg2 titre"],
  [".anat .dg", "couleur de degré (texte)"], [".anat .ch", "couleur de fonction (texte)"], [".chord span", "fg2 accords"],
  [".tonics button[aria-pressed=true]", "blanc sur accent"], [".play span", "blanc sur bouton Jouer"], [".pill.install span", "blanc sur Installer"],
];
const srv = await startServer(), b = await chromium.launch(), out = {};
for (const scheme of ["light", "dark"]) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, serviceWorkers: "block" })).newPage();
  await p.goto(srv.url); await p.waitForFunction(() => window.__app);
  await p.evaluate(() => window.__app.update({ acc: "simple", panel: "anat", hand: "right", scale: "major", tonic: 0, oct: 1 }));
  await p.waitForTimeout(800);
  const png = (await p.screenshot()).toString("base64");
  out[scheme] = await p.evaluate(async ({ png, SEL }) => {
    const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    const lum = (v3) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(v3[0]) + 0.7152 * f(v3[1]) + 0.0722 * f(v3[2]); };
    const res = {};
    for (const [sel, name] of SEL) {
      const all = [...document.querySelectorAll(sel)].filter((e) => e.offsetWidth);
      if (!all.length) { res[name] = "absent"; continue; }
      let worst = Infinity, fs = "";
      for (const e of all.slice(0, 12)) {
        const r = e.getBoundingClientRect(), one = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        one.fillStyle = getComputedStyle(e).color; one.fillRect(0, 0, 1, 1); const px = one.getImageData(0, 0, 1, 1).data, cs = [px[0], px[1], px[2], px[3] / 255];
        // fond : pixel à gauche du texte, dans la boîte de l'élément ou juste à côté
        const bx = Math.max(0, Math.round(r.left + 1)), by = Math.round(r.top + 2);
        const bg = x.getImageData(bx, by, 1, 1).data;
        const a = cs[3] ?? 1, txt = [0, 1, 2].map((i) => cs[i] * a + bg[i] * (1 - a));
        const L1 = lum(txt), L2 = lum(bg), k = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        if (k < worst) { worst = k; fs = getComputedStyle(e).fontSize + " " + getComputedStyle(e).fontWeight; }
      }
      res[name] = worst.toFixed(2) + ":1 (" + fs + ")";
    }
    return res;
  }, { png, SEL });
}
console.table(Object.fromEntries(Object.keys(out.light).map((k) => [k, { clair: out.light[k], sombre: out.dark[k] }])));
await b.close(); await srv.close();

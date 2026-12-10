// Accessibilité (axe-core) et mise en page sur plusieurs formats d'écran.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { startServer } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let browser, server;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await server?.close(); });

async function open(width, height, colorScheme, setup) {
  // bypassCSP : uniquement pour injecter axe-core, la CSP de la page interdisant tout script en ligne.
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme, serviceWorkers: "block", bypassCSP: true });
  const page = await ctx.newPage();
  await page.goto(server.url); await page.waitForFunction(() => window.__app);
  await page.evaluate((o) => window.__app.update(o), setup);
  return { ctx, page };
}

for (const [w, h, scheme, setup] of [
  [1440, 900, "light", { acc: "simple", panel: "anat" }],
  [1440, 900, "dark", { acc: "simple", mode: "quiz", panel: "staff" }],
  [1280, 720, "light", { panel: "about", hand: "both" }],
  [390, 844, "light", { panel: "anat" }],
]) {
  test(`axe-core : aucune violation (${w}x${h}, ${scheme})`, async () => {
    const { ctx, page } = await open(w, h, scheme, setup);
    await page.addScriptTag({ path: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations
      .map((x) => `${x.id} : ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`));
    assert.deepEqual(v, []);
    await ctx.close();
  });
}

test("mise en page : la liste des gammes tient sans défiler sur un portable (1366x768)", async () => {
  const { ctx, page } = await open(1366, 768, "light", {});
  const over = await page.evaluate(() => { const e = document.querySelector("#left"); return e.scrollHeight - e.clientHeight; });
  assert.ok(over <= 1, `colonne gauche : ${over} px masqués`);
  await ctx.close();
});

test("mise en page : téléphone à l'horizontale, touches jouables et barre de lecture visible", async () => {
  const { ctx, page } = await open(844, 390, "light", {});
  const r = await page.evaluate(() => {
    const kb = document.querySelector("#kb").getBoundingClientRect();
    const white = [...document.querySelectorAll("#kb .key")].map((k) => k.getBoundingClientRect()).filter((b) => b.height > kb.height * 0.4);
    const tp = document.querySelector("#transport").getBoundingClientRect();
    return { minKey: Math.min(...white.map((b) => b.width)), transportBottom: tp.bottom, fixed: getComputedStyle(document.querySelector("#transport")).position };
  });
  assert.ok(r.minKey >= 24, `touche blanche de ${r.minKey.toFixed(1)} px`);
  assert.equal(r.fixed, "fixed");
  assert.ok(r.transportBottom <= 390);
  await ctx.close();
});

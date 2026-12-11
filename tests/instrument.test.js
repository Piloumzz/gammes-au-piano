// Jouer à l'instrument : pédale, relance par la tonique, retour en direct, mode pupitre, volumes, écran allumé.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { startServer, openApp } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let browser, server;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await server?.close(); });

const QUIZ = { mode: "quiz", scale: "major", tonic: 0, hand: "right", oct: 1, dir: "up", bpm: 120, metro: false, latency: 0, help: true };
const TS_FOR = "(A, t) => { const pn = performance.now(); return pn + (t - A.evTime(pn)) * 1000; }";

test("pédale de sustain : lance puis relance un essai en rythme ; désactivée, elle ne fait rien", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate((o) => window.__app.update(o), QUIZ);
  await page.click("#bMain"); await page.click("#bMain"); // geste (contexte audio créé), puis arrêt de l'essai
  const r = await page.evaluate(async () => {
    const A = window.__app, cc = (v) => A.onMidi({ data: [0xb0, 64, v], timeStamp: performance.now() });
    A.update({ pedal: true });
    const before = !!A.Q.rhythm;
    cc(127); const t0a = A.Q.rhythm?.t0;
    cc(90);                                   // toujours enfoncée (demi-pédale) : pas de nouveau déclenchement
    const same = A.Q.rhythm?.t0 === t0a;
    await new Promise((ok) => setTimeout(ok, 30));
    cc(0); cc(127); const t0b = A.Q.rhythm?.t0; // relevée puis enfoncée : relance
    cc(0); A.update({ pedal: false }); A.update({ mode: "quiz" });
    const off0 = A.Q.rhythm; cc(127);
    return { before, started: t0a != null, same, restarted: t0b > t0a, off: A.Q.rhythm === off0 };
  });
  assert.deepEqual(r, { before: false, started: true, same: true, restarted: true, off: true });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("essai libre terminé : rejouer la tonique relance un essai (après une seconde de garde)", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate((o) => window.__app.update(o), QUIZ);
  const r = await page.evaluate(async () => {
    const A = window.__app;
    for (const n of A.D.seq) A.press(n.midi, "midi", performance.now(), 80);
    const done = A.Q.done;
    A.press(A.D.seq[0].midi, "midi", performance.now(), 80); // trop tôt : ignoré
    const guarded = A.Q.done;
    await new Promise((ok) => setTimeout(ok, 1050));
    A.press(A.D.seq[0].midi + 12, "midi", performance.now(), 80); // même note, autre octave : accepté au MIDI
    return { done, guarded, restarted: !A.Q.done, step: A.S.step };
  });
  assert.deepEqual(r, { done: true, guarded: true, restarted: true, step: 0 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("retour en direct : dans le temps, en avance, en retard, fausse note (avec flash)", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate((o) => window.__app.update(o), QUIZ);
  await page.click("#bMain");
  await page.waitForFunction(() => window.__app.Q.rhythm);
  const r = await page.evaluate((tsFor) => {
    const A = window.__app, at = eval(tsFor), { t0, beat } = A.Q.rhythm, seq = A.D.seq, live = () => document.querySelector("#live").textContent;
    const out = [];
    A.onMidi({ data: [0x90, seq[0].midi, 80], timeStamp: at(A, t0 + 0.01) }); out.push(live());
    A.onMidi({ data: [0x90, seq[1].midi, 80], timeStamp: at(A, t0 + beat - 0.2) }); out.push(live());
    A.onMidi({ data: [0x90, seq[2].midi, 80], timeStamp: at(A, t0 + 2 * beat + 0.2) }); out.push(live());
    A.onMidi({ data: [0x90, seq[3].midi + 1, 80], timeStamp: at(A, t0 + 3 * beat) }); out.push(live());
    out.push(document.querySelector("#missFx").classList.contains("on"));
    return out;
  }, TS_FOR);
  assert.equal(r[0], "✓ dans le temps");
  assert.match(r[1], /^← en avance 200 ms$/);
  assert.match(r[2], /^en retard 200 ms →$/);
  assert.equal(r[3], "✗ fausse note");
  assert.equal(r[4], true);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.querySelector("#missFx").classList.contains("on")), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("mode pupitre : note suivante et doigté en grand, réglages masqués, Échap pour sortir", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url, { width: 1280, height: 720 });
  await page.evaluate((o) => window.__app.update(o), { ...QUIZ, tonic: 2 });
  await page.click('[data-act="stage"]');
  const r = await page.evaluate(() => {
    const A = window.__app, vis = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; };
    A.press(A.D.seq[0].midi, "click");
    return { on: document.body.classList.contains("stage"), note: document.querySelector(".st-note").textContent,
      sub: document.querySelector(".st-sub").textContent, step: document.querySelector(".st-step").textContent,
      size: parseFloat(getComputedStyle(document.querySelector(".st-note")).fontSize),
      right: vis("#right"), left: vis("#left"), exit: vis("#stageExit") };
  });
  assert.deepEqual({ ...r, size: undefined }, { on: true, note: "Mi", sub: "doigt 2", step: "2 / 8", size: undefined, right: false, left: false, exit: true });
  assert.ok(r.size >= 64, `note affichée en ${r.size} px`);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.body.classList.contains("stage")), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("mode pupitre : aucune violation axe-core, clavier assez grand en paysage téléphone", async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: "block", bypassCSP: true });
  const page = await ctx.newPage();
  await page.goto(server.url); await page.waitForFunction(() => window.__app);
  await page.evaluate((o) => { window.__app.update(o); window.__app.setStage(true); }, QUIZ);
  await page.waitForTimeout(100);
  const kbH = await page.evaluate(() => document.querySelector("#kb").getBoundingClientRect().height);
  assert.ok(kbH >= 120, `clavier de ${kbH.toFixed(0)} px de haut`);
  await page.addScriptTag({ path: AXE });
  const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations
    .map((x) => `${x.id} : ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`));
  assert.deepEqual(v, []);
  await ctx.close();
});

test("volumes : le curseur règle et enregistre sans redessiner la carte ; valeurs bornées au chargement", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const r = await page.evaluate(() => {
    const s = document.querySelector('[data-vol="volMetro"]');
    s.value = 30; s.dispatchEvent(new Event("input", { bubbles: true }));
    const same = document.querySelector('[data-vol="volMetro"]') === s;
    return { v: window.__app.S.volMetro, label: s.nextElementSibling.textContent, same,
      saved: JSON.parse(localStorage.getItem("gammes-settings-v1")).volMetro };
  });
  assert.deepEqual(r, { v: 30, label: "30", same: true, saved: 30 });
  await page.evaluate(() => localStorage.setItem("gammes-settings-v1", JSON.stringify({ volPiano: 400, volAcc: -5, volMetro: "x" })));
  await page.reload(); await page.waitForFunction(() => window.__app);
  const v = await page.evaluate(() => [window.__app.S.volPiano, window.__app.S.volAcc, window.__app.S.volMetro]);
  assert.deepEqual(v, [100, 0, 80]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("écran allumé : verrou demandé au premier geste, relâché quand on désactive", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const supported = await page.evaluate(() => "wakeLock" in navigator);
  if (!supported) { await ctx.close(); return; } // navigateur sans l'API : rien à tester
  await page.click("#bMain");
  await page.waitForFunction(() => window.__app.wakeActive(), null, { timeout: 3000 }).catch(() => {});
  const got = await page.evaluate(() => window.__app.wakeActive());
  // Chromium sans écran peut refuser le verrou : dans ce cas on vérifie seulement l'absence d'erreur.
  if (got) {
    await page.evaluate(() => window.__app.update({ wake: false }));
    assert.equal(await page.evaluate(() => window.__app.wakeActive()), false);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

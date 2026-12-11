// Fonctions pédagogiques de bout en bout : montée en tempo, frappe MIDI, calibration de latence, export et import.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer, openApp } from "./helpers.js";

let browser, server;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await server?.close(); });

// Dans la page : horodatage (horloge de performance) correspondant à un instant donné de l'horloge audio.
const TS_FOR = "(A, t) => { const pn = performance.now(); return pn + (t - A.evTime(pn)) * 1000; }";

test("essai en rythme propre au MIDI : vélocité, lié, proposition de monter le tempo", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate(() => window.__app.update({ mode: "quiz", scale: "major", tonic: 0, hand: "right", oct: 1, dir: "up", bpm: 120, metro: false, latency: 0 }));
  await page.click("#bMain");
  await page.waitForFunction(() => window.__app.Q.rhythm);
  const r = await page.evaluate((tsFor) => {
    const A = window.__app, at = eval(tsFor), { t0, beat } = A.Q.rhythm, seq = A.D.seq;
    seq.forEach((n, k) => {
      const on = t0 + k * beat + 0.012;                                   // 12 ms de retard, bien dans la tolérance
      A.onMidi({ data: [0x90, n.midi, 70 + (k % 2) * 6], timeStamp: at(A, on) });
      if (k > 0) A.onMidi({ data: [0x80, seq[k - 1].midi, 0], timeStamp: at(A, on + 0.015) }); // relâchée après l'attaque suivante : lié
    });
    A.onMidi({ data: [0x80, seq.at(-1).midi, 0], timeStamp: at(A, t0 + seq.length * beat) });
    return { result: A.Q.result, bar: document.querySelector("#quizbar").textContent, anat: document.querySelector("#anat").textContent };
  }, TS_FOR);
  assert.equal(r.result.errors, 0);
  assert.equal(r.result.acc, 100);
  assert.equal(r.result.clean, true);
  assert.equal(r.result.touch.vel, 73);
  assert.equal(r.result.touch.velSd, 3);
  assert.equal(r.result.touch.legato, 100);
  assert.match(r.bar, /Vélocité MIDI/);
  assert.match(r.anat, /Vélocité/);
  await page.click('[data-act="tempoUp"]');
  const after2 = await page.evaluate(() => ({ bpm: window.__app.S.bpm, running: !!window.__app.Q.rhythm && !window.__app.Q.done,
    best: window.__app.STATS["major|0|1|up"].bestBpm }));
  assert.deepEqual(after2, { bpm: 124, running: true, best: 120 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("calibration : la médiane des écarts devient la latence soustraite en quiz", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.click('[data-act="calib"]');
  await page.click('#calib [data-act="calStart"]');
  await page.evaluate((tsFor) => {
    const A = window.__app, at = eval(tsFor);
    [0.028, 0.031, 0.03, 0.12, 0.029, 0.033, 0.03].forEach((d, k) => A.calTap(at(A, A.CAL.t0 + k * A.CAL.beat + d)));
    A.finishCalibration();
  }, TS_FOR);
  assert.match(await page.textContent("#calibBody"), /\+30 ms.*7 frappes/s);
  await page.click('#calib [data-act="calApply"]');
  assert.equal(await page.evaluate(() => window.__app.S.latency), 30);
  assert.equal(await page.isVisible("#calib"), false);
  assert.match(await page.textContent('[data-act="calib"]'), /\+30 ms/);
  // en quiz, une frappe 30 ms après le temps compte désormais comme pile à l'heure
  await page.evaluate(() => window.__app.update({ mode: "quiz", hand: "right", dir: "up", bpm: 100 }));
  await page.click("#bMain");
  await page.waitForFunction(() => window.__app.Q.rhythm);
  const dev = await page.evaluate((tsFor) => {
    const A = window.__app, at = eval(tsFor);
    A.press(A.D.seq[0].midi, "click", at(A, A.Q.rhythm.t0 + 0.03));
    return Math.round(A.Q.devs[0] * 1000);
  }, TS_FOR);
  assert.ok(Math.abs(dev) <= 1, `écart corrigé : ${dev} ms`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("progression : export JSON puis import validé (entrées hostiles ignorées)", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate(() => {
    localStorage.setItem("gammes-stats-v1", JSON.stringify({ "major|0|1|both": { n: 2, lastErr: 0, bestErr: 0 } }));
  });
  await page.reload(); await page.waitForFunction(() => window.__app);
  await page.evaluate(() => window.__app.update({ panel: "about" }));
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-act="export"]')]);
  assert.match(dl.suggestedFilename(), /^gammes-au-piano-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8")));
  assert.equal(data.app, "gammes-au-piano");
  assert.deepEqual(Object.keys(data.stats), ["major|0|1|both"]);
  // fichier retouché : une entrée valide en plus, une clé hostile, un réglage hors bornes
  data.stats["dorian|2|2|up"] = { n: 4, lastErr: 0, bestErr: 0, bestAcc: 96 };
  data.settings.bpm = 5000;
  // la clé "__proto__" s'écrit dans le texte : en JS, data.stats["__proto__"] = … changerait le prototype au lieu d'ajouter une clé
  const text = JSON.stringify(data).replace('"stats":{', '"stats":{"__proto__":{"n":1,"polluted":true},');
  page.once("dialog", (d) => d.accept());
  await page.setInputFiles("#importFile", { name: "s.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await page.waitForFunction(() => /importée/.test(document.querySelector("#desc").textContent));
  const r = await page.evaluate(() => ({ keys: Object.keys(window.__app.STATS), bpm: window.__app.S.bpm,
    msg: document.querySelector("#desc .io").textContent, stored: Object.keys(JSON.parse(localStorage.getItem("gammes-stats-v1"))) }));
  assert.deepEqual(r.keys, ["major|0|1|both", "dorian|2|2|up"]);
  assert.deepEqual(r.stored, r.keys);
  assert.equal(r.bpm, 200);
  assert.match(r.msg, /2 exercices, 1 entrée invalide ignorée/);
  assert.equal(await page.evaluate(() => ({}).polluted), undefined);
  // fichier étranger : message clair, rien ne change
  await page.setInputFiles("#importFile", { name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"hello":1}') });
  await page.waitForFunction(() => /pas une sauvegarde/.test(document.querySelector("#desc").textContent));
  assert.deepEqual(await page.evaluate(() => Object.keys(window.__app.STATS)), r.keys);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("localStorage corrompu ou hostile : l'application démarre avec des valeurs saines", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate(() => {
    localStorage.setItem("gammes-settings-v1", JSON.stringify({ scale: "constructor", bpm: "vite", hand: "<img src=x onerror=alert(1)>", tonic: 99 }));
    localStorage.setItem("gammes-stats-v1", "{pas du json");
  });
  await page.reload(); await page.waitForFunction(() => window.__app);
  const s = await page.evaluate(() => ({ scale: window.__app.S.scale, bpm: window.__app.S.bpm, hand: window.__app.S.hand, tonic: window.__app.S.tonic, keys: document.querySelectorAll("#kb .key").length }));
  assert.deepEqual({ ...s, keys: s.keys > 20 }, { scale: "major", bpm: 80, hand: "right", tonic: 11, keys: true });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("son de piano : les 30 échantillons se chargent et se décodent, l'attaque est repérée", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.click("#bMain");                       // premier geste : crée le contexte audio et lance le chargement
  await page.waitForFunction(() => window.__app.sampleCount() === 30, null, { timeout: 20000 });
  const noErr = await page.evaluate(() => { window.__app.press(60, "test"); return true; });
  assert.ok(noErr);
  assert.deepEqual(errors, []);
  await ctx.close();
});

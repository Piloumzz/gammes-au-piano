// Tests de bout en bout : l'application réelle, dans Chromium.
// Lancer : npm test   (la première fois en CI : npx playwright install --with-deps chromium)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer, openApp } from "./helpers.js";

let browser, server;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await server?.close(); });

test("toutes les combinaisons de réglages produisent une séquence valide", { timeout: 180_000 }, async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const bad = await page.evaluate(() => {
    const A = window.__app, bad = [];
    const hands = [["right", "parallel"], ["left", "parallel"], ["both", "parallel"], ["both", "contrary"]];
    for (const scale of A.SCALES.map((s) => s.id)) for (const tonic of [0, 1, 6, 11]) for (const [hand, motion] of hands)
      for (const ex of ["scale", "arp"]) for (const oct of [1, 2]) for (const dir of ["up", "down", "both"]) for (const acc of ["off", "simple", "free"]) {
        A.update({ scale, tonic, hand, motion, ex, oct, dir, acc });
        const D = A.D, id = `${scale}/${tonic}/${hand}/${motion}/${ex}/${oct}/${dir}/${acc}`;
        const all = D.seq.flatMap((n) => (n.lh ? [n, n.lh] : [n]));
        if (all.some((n) => n.midi < 21 || n.midi > 108)) bad.push("hors clavier " + id);
        if (D.both && !D.contrary && D.seq.some((n) => n.midi - n.lh.midi !== 12)) bad.push("parallèle " + id);
        if (D.both && D.contrary && dir !== "down" && D.seq[0].midi !== D.seq[0].lh.midi) bad.push("unisson " + id);
        if (D.seq[0].sp.L !== D.T.L) bad.push("tonique " + id);
      }
    return bad.slice(0, 10);
  });
  assert.deepEqual(bad, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("orthographe musicale et doigtés", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const r = await page.evaluate(() => {
    const A = window.__app;
    const names = (o) => { A.update(o); return A.D.seq.map((x) => A.nm(x.sp) + (x.lh ? "/" + A.nm(x.lh.sp) : "")).join(" "); };
    const fingers = () => A.D.seq.map((x) => (x.lh ? `${x.f}/${x.lh.f}` : x.f)).join(" ");
    A.update({ nota: "en", enh: "auto", acc: "off" });
    const out = {};
    out.locrianB = names({ scale: "locrian", tonic: 11, hand: "right", ex: "scale", oct: 1, dir: "up" });
    out.wholeC = names({ scale: "whole", tonic: 0 });
    out.chrom = names({ scale: "chrom", tonic: 0, dir: "both" });
    out.chromF = fingers();
    out.fSharpMajor = names({ scale: "major", tonic: 6, dir: "up" });
    out.gSharpHarm = names({ scale: "hminor", tonic: 8 });
    out.arpAmin = names({ scale: "nminor", tonic: 9, ex: "arp", oct: 2 });
    out.contraryC = names({ scale: "major", tonic: 0, ex: "scale", hand: "both", motion: "contrary", dir: "up", oct: 1 });
    out.contraryF = fingers();
    names({ tonic: 1, motion: "parallel" });
    out.parallelDbF = fingers();
    return out;
  });
  assert.equal(r.locrianB, "B C D E F G A B");
  assert.equal(r.wholeC, "C D E F♯ G♯ A♯ C");
  assert.equal(r.chrom, "C C♯ D D♯ E F F♯ G G♯ A A♯ B C B B♭ A A♭ G G♭ F E E♭ D D♭ C");
  assert.equal(r.chromF, "1 3 1 3 1 2 3 1 3 1 3 1 2 1 3 1 3 1 3 2 1 3 1 3 1");
  assert.equal(r.fSharpMajor, "F♯ G♯ A♯ B C♯ D♯ E♯ F♯");
  assert.equal(r.gSharpHarm, "G♯ A♯ B C♯ D♯ E F𝄪 G♯");
  assert.equal(r.arpAmin, "A C E A C E A");
  assert.equal(r.contraryC, "C/C D/B E/A F/G G/F A/E B/D C/C");
  assert.equal(r.contraryF, "1/1 2/2 3/3 1/1 2/2 3/3 4/4 5/5");
  assert.equal(r.parallelDbF, "2/3 3/2 1/1 2/4 3/3 4/2 1/1 2/3");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("quiz à deux mains : clavier d'ordinateur, MIDI dans une autre octave, erreurs", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const r = await page.evaluate(() => {
    const A = window.__app, out = {};
    A.update({ nota: "fr", scale: "hminor", tonic: 6, hand: "both", motion: "parallel", dir: "both", oct: 2, mode: "quiz", ex: "scale", acc: "off" });
    for (const n of A.D.seq) A.press(n.midi, "pc");                       // une frappe valide les deux mains
    out.pc = { done: A.Q.done, errors: A.Q.errors };
    A.update({ motion: "contrary" });
    for (const n of A.D.seq) for (const m of A.stepNotes(n)) A.press(m + 24, "midi"); // autre octave : accepté en MIDI
    out.midi = { done: A.Q.done, errors: A.Q.errors };
    A.update({ motion: "parallel" });
    const first = A.D.seq[0];
    A.press(first.midi + 1, "click"); out.err = A.Q.errors;                // mauvaise note
    A.press(first.midi, "click"); A.press(first.midi, "click");            // note déjà validée rejouée : ignorée
    out.dup = { errors: A.Q.errors, step: A.S.step };
    A.press(first.lh.midi, "click"); out.step = A.S.step;                  // seconde main : le pas avance
    return out;
  });
  assert.deepEqual(r.pc, { done: true, errors: 0 });
  assert.deepEqual(r.midi, { done: true, errors: 0 });
  assert.equal(r.err, 1);
  assert.deepEqual(r.dup, { errors: 1, step: -1 });
  assert.equal(r.step, 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("un nom de périphérique MIDI hostile est affiché comme du texte", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const r = await page.evaluate(() => {
    const A = window.__app;
    A.update({ fold: {} });
    A.MIDI.status = 'MIDI : <img src=x onerror="window.__pwn=1">';
    A.renderInputs();
    return { img: !!document.querySelector("#inputs img"), pwn: !!window.__pwn, text: document.querySelector("#inputs .foot").textContent };
  });
  assert.equal(r.img, false);
  assert.equal(r.pwn, false);
  assert.match(r.text, /<img src=x/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("clavier : Espace active le bouton focalisé, sinon lance la lecture ; clavier SVG en tabulation itinérante", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate(() => window.__app.update({ hand: "right", tonic: 0, mode: "listen" }));
  await page.focus('[data-set="tonic"][data-val="2"]');
  await page.keyboard.press("Space");
  assert.deepEqual(await page.evaluate(() => ({ t: window.__app.S.tonic, p: window.__app.S.playing })), { t: 2, p: false });
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => window.__app.S.playing), true);
  await page.keyboard.press("Space");
  assert.equal(await page.locator('#kb .key[tabindex="0"]').count(), 1);
  const start = Number(await page.getAttribute('#kb .key[tabindex="0"]', "data-midi"));
  await page.focus('#kb .key[tabindex="0"]');
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
  assert.equal(Number(await page.evaluate(() => document.activeElement.dataset.midi)), start + 2);
  assert.equal(await page.locator('#kb .key[tabindex="0"]').count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("un réglage secondaire ne reconstruit pas les colonnes", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  const same = await page.evaluate(() => {
    const a = document.querySelector("#left section"), b = document.querySelector("#right section");
    window.__app.update({ bpm: 100 }); window.__app.update({ sound: false }); window.__app.update({ sound: true });
    return a === document.querySelector("#left section") && b === document.querySelector("#right section");
  });
  assert.equal(same, true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("CSP : aucune violation à l'usage, un script injecté est bloqué", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url);
  await page.evaluate(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
  });
  // parcours courant : changer de gamme, de mode, de panneau, jouer
  await page.click('[data-set="scale"][data-val="\\"blues\\""]');
  await page.click('[data-set="panel"][data-val="\\"staff\\""]');
  await page.click('[data-set="panel"][data-val="\\"about\\""]');
  await page.click('[data-set="mode"][data-val="\\"quiz\\""]');
  await page.click("#bMain");
  const legit = await page.evaluate(() => window.__csp.slice());
  assert.deepEqual(legit, []);
  // injection : script en ligne et gestionnaire d'événement en attribut
  const r = await page.evaluate(async () => {
    const s = document.createElement("script"); s.textContent = "window.__pwn = 1"; document.body.append(s);
    const d = document.createElement("div"); d.innerHTML = '<img src="x.png" onerror="window.__pwn2 = 1">'; document.body.append(d);
    await new Promise((ok) => setTimeout(ok, 300));
    return { pwn: !!window.__pwn, pwn2: !!window.__pwn2, v: window.__csp.map((x) => x.split(" ")[0]) };
  });
  assert.equal(r.pwn, false);
  assert.equal(r.pwn2, false);
  assert.ok(r.v.includes("script-src-elem"), r.v.join());
  assert.ok(errors.every((e) => /Content Security Policy|x\.png|404/.test(e)), errors.join("\n"));
  await ctx.close();
});

test("PWA : installable selon Chrome, service worker actif, fonctionne hors ligne", async () => {
  const { page, errors, ctx } = await openApp(browser, server.url, { serviceWorkers: "allow" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await ctx.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors, []);
  await page.reload(); await page.waitForFunction(() => window.__app); // la page passe sous le contrôle du service worker
  await ctx.setOffline(true);
  await page.reload(); await page.waitForFunction(() => window.__app);
  assert.ok((await page.locator("#kb .key").count()) > 20);
  await ctx.setOffline(false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

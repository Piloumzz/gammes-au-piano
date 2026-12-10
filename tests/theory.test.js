// Tests unitaires sous Node, sans navigateur : la théorie est un module pur.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { SC, SCALES, buildExercise, chooseTonic, noteName } from "../js/theory.js";
import { esc } from "../js/util.js";
import { ROOT } from "./helpers.js";

const ex = (o) => buildExercise({ tonic: 0, scale: "major", oct: 1, dir: "up", hand: "right", motion: "parallel",
  ex: "scale", sev: false, acc: "off", freeIdx: 0, enh: "auto", ...o });
const names = (e) => e.seq.map((x) => noteName(x.sp, "en")).join(" ");
const sig = (o) => { const e = ex(o); return e.sig.list.length + (e.sig.list.length ? (e.sig.sharp ? "♯" : "♭") : ""); };

test("orthographe : une lettre par degré, enharmonie choisie ou forcée", () => {
  assert.equal(names(ex({ tonic: 6 })), "F♯ G♯ A♯ B C♯ D♯ E♯ F♯");
  assert.equal(names(ex({ tonic: 6, enh: "flat" })), "G♭ A♭ B♭ C♭ D♭ E♭ F G♭");
  assert.equal(names(ex({ tonic: 1, enh: "sharp" })), "C♯ D♯ E♯ F♯ G♯ A♯ B♯ C♯");
  assert.equal(names(ex({ tonic: 9, scale: "mminor", dir: "both" })), "A B C D E F♯ G♯ A G F E D C B A");
  assert.equal(noteName({ L: 0, a: 0 }, "fr"), "Do");
  assert.equal(noteName({ L: 3, a: 2 }, "fr"), "Fa𝄪");
});

test("armures", () => {
  assert.equal(sig({ tonic: 6 }), "6♯");
  assert.equal(sig({ tonic: 6, enh: "flat" }), "6♭");
  assert.equal(sig({ tonic: 1, enh: "sharp" }), "7♯");
  assert.equal(sig({ tonic: 1 }), "5♭");                    // auto : Ré♭ plutôt que Do♯
  assert.equal(sig({ tonic: 9, scale: "nminor" }), "0");    // La mineur = Do majeur
  assert.equal(sig({ tonic: 2, scale: "dorian" }), "0");    // Ré dorien = Do majeur
  assert.equal(sig({ tonic: 0, scale: "whole" }), "0");     // gamme symétrique : pas d'armure
});

test("écriture automatique de la tonique noire selon le mode", () => {
  const a = (pc, s) => chooseTonic(pc, SC[s]).a;
  assert.equal(a(3, "major"), -1);   // Mi♭ majeur (3♭) plutôt que Ré♯ (9♯)
  assert.equal(a(8, "nminor"), 1);   // Sol♯ mineur (5♯) plutôt que La♭ mineur (7♭)
  assert.equal(a(10, "nminor"), -1); // Si♭ mineur
});

test("accords diatoniques et septièmes", () => {
  assert.equal(ex({ acc: "simple" }).K.map((c) => c.numeral + ":" + noteName(c.root, "en") + c.sym).join(" "),
    "I:C ii:Dm iii:Em IV:F V:G vi:Am vii°:B°");
  assert.equal(ex({ acc: "simple", sev: true }).K.map((c) => c.sym).join(" "), "maj7 m7 m7 maj7 7 m7 ø7");
  assert.equal(ex({ scale: "blues", acc: "simple" }).K.map((c) => c.numeral).join(" "), "I7 IV7 V7");
  assert.deepEqual(ex({ scale: "whole", acc: "simple" }).K, []);
});

test("mains ensemble : parallèle à l'octave, contraire depuis l'unisson", () => {
  for (const s of SCALES) for (const tonic of [0, 5, 11]) {
    const par = ex({ scale: s.id, tonic, hand: "both", dir: "both", oct: 2 });
    assert.ok(par.seq.every((n) => n.midi - n.lh.midi === 12), `${s.id} ${tonic} parallèle`);
    const con = ex({ scale: s.id, tonic, hand: "both", motion: "contrary", dir: "both" });
    assert.equal(con.seq[0].midi, con.seq[0].lh.midi, `${s.id} ${tonic} unisson`);
    assert.equal(con.seq.at(-1).midi, con.seq.at(-1).lh.midi, `${s.id} ${tonic} retour à l'unisson`);
  }
});

test("esc neutralise les caractères HTML", () => {
  assert.equal(esc(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
});

test("le service worker met en cache tous les fichiers de l'application", async () => {
  const sw = await readFile(path.join(ROOT, "sw.js"), "utf8");
  const shell = new Set([...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]));
  const need = ["index.html", "manifest.webmanifest", "css/app.css", "fonts/music.woff2",
    ...(await readdir(path.join(ROOT, "js"))).filter((f) => f.endsWith(".js")).map((f) => "js/" + f)];
  assert.deepEqual(need.filter((f) => !shell.has(f)), []);
});

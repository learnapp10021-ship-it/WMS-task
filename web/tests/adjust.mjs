/* File adjustment: salah item -> file NOL = minus stok sistem, file AKTUAL = jumlah yang diinput. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";

const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const bundle = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "tests/logic-entry.ts")], bundle: true, write: false, format: "iife", globalName: "APP" }).outputFiles[0].text;
const ctx = vm.createContext({ console, setTimeout: () => 0, clearTimeout() {}, crypto, TextEncoder, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, window: {}, document: { getElementById: () => null, addEventListener() {} } });
vm.runInContext(bundle + ";globalThis.APP=APP", ctx);
const A = ctx.APP, conf = A.defaultConf();
const row = (sku, sys, act, x = 0) => ({ sku, name: sku, sys, act, x });
const t = new Date().toISOString(), entry = (id, rack, type, rows) => ({ id, t, a: "ok", rack, area: "A1", pic: "p_wirja", name: "n", type, rows });
const racks = Object.fromEntries(["A1-01-A", "A1-02-A", "A1-03-A"].map((c) => [c, { area: "A1", status: "", items: [] }]));
Object.assign(A.D, { conf, racks, who: conf.people.find((p) => p.role === "admin").id, installed: Date.now() - 864e5, log: [
  entry("e1", "A1-01-A", "item", [row("111", 5000, 0), row("999", 0, 4800, 1)]),            /* salah item */
  entry("e2", "A1-02-A", "item", [row("222", 2000, 0), row("333", 150, 150), row("444", 0, 7), row("888", 0, 25, 1)]),
  entry("e3", "A1-03-A", "stock", [row("555", 100, 90), row("666", 40, 40)]),
] });
A.dirty?.();
const b = A.build(), q = (l) => l.map((r) => [r[3], r[4], r[6]]).sort((x, y) => x[1] - y[1]), plain = (v) => JSON.parse(JSON.stringify(v));
assert.deepEqual(plain(q(b.n0)), [["A1-01A", 111, -5000], ["A1-02A", 222, -2000], ["A1-02A", 333, -150]], "file NOL = minus stok sistem; item baru dan stok 0 tidak ditulis");
assert.deepEqual(plain(q(b.n1)), [["A1-02A", 333, 150], ["A1-02A", 444, 7], ["A1-02A", 888, 25], ["A1-01A", 999, 4800]], "file AKTUAL = jumlah yang diinput");
assert.deepEqual(plain(q(b.st)), [["A1-03A", 555, -10]], "koreksi Stock tidak berubah");
/* hasil akhir di WMS (stok awal + file NOL + file AKTUAL) sama dengan hitungan fisik */
for (const e of A.D.log.filter((x) => x.type === "item")) for (const r of e.rows) {
  const jml = (l) => l.filter((y) => y[3] === A.adjRak(e.rack) && String(y[4]) === r.sku).reduce((s, y) => s + y[6], 0);
  assert.equal(r.sys + jml(b.n0) + jml(b.n1), r.act, `stok akhir ${e.rack} ${r.sku}`);
}
console.log("File adjustment LULUS");

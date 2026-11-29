/* Benchmark logika data besar (Node, tanpa browser). Data sintetis: RACKS rak x ITEMS item, ENTRIES entri riwayat.
   Pakai: node tests/bench.mjs [racks] [entries]. Hasil dipakai sebagai bukti optimasi, bukan tes lulus/gagal (kecuali batas longgar di --check). */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const RACKS = +process.argv[2] || 5000, ENTRIES = +process.argv[3] || 60000, ITEMS = 6;
const bundle = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "tests/logic-entry.ts")], bundle: true, write: false, format: "iife", globalName: "APP" }).outputFiles[0].text;
const store = {}; const c = { console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, crypto, TextEncoder, navigator: {}, performance, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) }, matchMedia: () => ({ matches: false }), window: {}, document: { getElementById: () => null, addEventListener() {}, querySelectorAll: () => [] }, location: { search: "" }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
c.globalThis = c; vm.createContext(c); vm.runInContext(bundle + ";globalThis.APP=APP", c); const A = c.APP;
const areas = Array.from({ length: 20 }, (_, i) => "A" + (i + 1)); A.D.conf = A.defaultConf(); A.D.conf.areas = areas.map((code) => ({ code, master: 0, pic: "", active: true, moves: [] }));
for (let i = 0; i < RACKS; i++) A.D.racks["R" + String(i).padStart(5, "0")] = { area: areas[i % 20], status: "", items: Array.from({ length: ITEMS }, (_, j) => ({ s: "SKU" + i + "-" + j, n: "Barang contoh nomor " + i + " varian " + j, q: 10 + j })) };
const now = Date.now(), log = [];
for (let i = 0; i < ENTRIES; i++) { const rack = "R" + String(i % RACKS).padStart(5, "0"); log.push({ id: "d-" + i, t: new Date(now - (i % 6) * 36e5 - i).toISOString(), a: "ok", rack, area: areas[(i % RACKS) % 20], pic: "p", name: "p", type: "stock", rows: Array.from({ length: ITEMS }, (_, j) => ({ sku: "SKU" + j, name: "n", sys: 10, act: j === 0 && i % 3 === 0 ? 8 : 10, x: 0 })) }); }
A.R.log = { "2026-11-28_p_0": log.slice(0, ENTRIES >> 1) }; A.D.log = log.slice(ENTRIES >> 1);
const t = (name, f, n = 5) => { f(); let best = Infinity, sum = 0; for (let i = 0; i < n; i++) { const s = performance.now(); f(); const d = performance.now() - s; sum += d; best = Math.min(best, d); } console.log(`${name.padEnd(46)} ${(sum / n).toFixed(1).padStart(8)} ms (min ${best.toFixed(1)})`); return sum / n; };
console.log(`Data: ${RACKS} rak x ${ITEMS} item, ${ENTRIES} entri riwayat`);
const r = {};
r.entries = t("entries() setelah emit (cache dibuang)", () => { A.dirty(); A.entries(); });
r.render = t("1 render: curDone + 3x doneIn + alerts + summary", () => { A.dirty(); A.curDone(); const s = A.conf().sched[0]; for (let i = 0; i < 3; i++) A.doneIn(0, Infinity); A.alerts(""); A.summary(s); });
r.rerender = t("render ke-2 tanpa perubahan data (emit UI saja)", () => { A.dirty(); A.curDone(); A.alerts(""); });
const q = "varian 3";
r.search = t(`filter pencarian rak per ketikan ("${q}")`, () => { A.dirty(); Object.entries(A.allRacks()).filter(([c, rk]) => c.toLowerCase().includes(q) || rk.items.some((i) => (i.s + " " + i.n).toLowerCase().includes(q))); });
r.allRacks = t("allRacks() dibangun ulang", () => { A.dirty(); A.allRacks(); });
r.mine = t("mine(): saring area + urut natural semua rak", () => { A.dirty(); const v = new Set(A.conf().areas.map((a) => a.code)); Object.entries(A.allRacks()).filter(([, rk]) => v.has(rk.area)).sort((a, b) => A.nat(a[0], b[0])); });
r.newtx = t("transaksi baru: push 1 entri lalu entries()+curDone()", () => { A.D.log.push({ id: "n" + Math.random(), t: new Date().toISOString(), a: "ok", rack: "R00001", area: "A2", pic: "p", name: "p", type: "stock", rows: [] }); A.curDone(); });
r.save = t("save(): JSON.stringify seluruh data lokal", () => { JSON.stringify(A.D); }, 3);
console.log(`Ukuran data lokal: ${(JSON.stringify(A.D).length / 1048576).toFixed(1)} MB`);
console.log("JSON:" + JSON.stringify(r));

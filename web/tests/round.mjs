/* Aturan putaran SO: rak selesai tetap tertutup lintas hari/minggu sampai Admin memulai putaran baru. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const bundle = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "tests/logic-entry.ts")], bundle: true, write: false, format: "iife", globalName: "APP" }).outputFiles[0].text;
const at = (s) => Date.parse(s + "+07:00");
let NOW = at("2026-12-01T09:00:00");
class FDate extends Date { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
const c = { Date: FDate, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, crypto, TextEncoder, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, window: {}, document: { addEventListener() {} } };
c.globalThis = c; vm.createContext(c); vm.runInContext(bundle + ";globalThis.APP=APP", c); const A = c.APP, J = (x) => JSON.parse(JSON.stringify(x));

const RACKS = ["A1-16-A", "A1-17-A", "A1-18-A", "A1-19-A", "B1-01-A"];
let n = 0;
const entry = (rack, t, a = "ok", extra = {}) => ({ id: "e" + n++, t: new Date(at(t)).toISOString(), a, rack, area: rack.slice(0, 2), pic: "p_a", name: "Andi", type: "stock", rows: [], ...extra });
function setup({ freq = "mingguan", target = { mode: "persen", val: 100 }, reopen, resets = {}, log = [] } = {}) {
  const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
  const conf = { rev: 0, people: [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")], areas: ["A1", "B1"].map((code) => ({ code, master: 0, pic: "p_a", active: true, moves: [], resets: resets[code] })),
    racks: {}, sched: [{ id: "s", name: "SO", freq, weekStart: 1, weekday: 6, time: "17:00", monthDay: 28, startDate: "", dueDate: "", target, who: [], warn: 24, active: true, since: at("2026-11-01T00:00:00") }], primary: "s", strict: false, adj: {}, reopen };
  Object.assign(A.D, { conf: A.normalize(J(conf)), racks: Object.fromEntries(RACKS.map((r) => [r, { area: r.slice(0, 2), status: "", items: [{ s: "1", n: "x", q: 1 }] }])), log, who: "p_a", installed: at("2026-11-01T00:00:00") });
  A.dirty(); return A.D.conf;
}
const open = () => RACKS.filter((r) => !A.curDone()[r]).join(" ");
const status = () => A.statusOf(A.D.conf.sched[0], "p_a");

/* 1. skenario permintaan: selesai 16 & 17, hari/minggu/bulan berikutnya tetap tersembunyi, juga untuk jadwal harian */
for (const freq of ["harian", "mingguan", "bulanan"]) {
  const log = [entry("A1-16-A", "2026-12-01T09:00:00"), entry("A1-17-A", "2026-12-01T09:10:00")];
  setup({ freq, log });
  for (const t of ["2026-12-01T12:00:00", "2026-12-02T08:00:00", "2026-12-07T08:00:00", "2027-02-01T08:00:00"]) { NOW = at(t); A.dirty(); assert.equal(open(), "A1-18-A A1-19-A B1-01-A", `${freq} ${t}`); }
}
/* 2. mode "cycle" = perilaku lama */
NOW = at("2026-12-02T08:00:00"); setup({ freq: "harian", reopen: "cycle", log: [entry("A1-16-A", "2026-12-01T09:00:00")] }); assert.equal(open(), RACKS.join(" "));
/* 3. putaran baru: hanya area yang direset yang terbuka; hasil setelah reset tertutup lagi */
NOW = at("2026-12-03T08:00:00");
const log3 = [entry("A1-16-A", "2026-12-01T09:00:00"), entry("B1-01-A", "2026-12-01T09:00:00")];
setup({ resets: { A1: [at("2026-12-02T00:00:00")] }, log: log3 }); assert.equal(open(), "A1-16-A A1-17-A A1-18-A A1-19-A");
log3.push(entry("A1-16-A", "2026-12-02T09:00:00")); setup({ resets: { A1: [at("2026-12-02T00:00:00")] }, log: log3 }); assert.equal(open(), "A1-17-A A1-18-A A1-19-A");
/* jam HP PIC tertinggal dari jam Admin: reset tetap langsung berlaku */
setup({ resets: { A1: [NOW + 5 * 60000] }, log: [entry("A1-16-A", "2026-12-01T09:00:00")] }); assert.ok(open().startsWith("A1-16-A"));
/* 4. pembatalan membuka rak yang selesai di minggu sebelumnya */
NOW = at("2026-12-09T08:00:00");
setup({ log: [entry("A1-16-A", "2026-12-01T09:00:00"), entry("A1-16-A", "2026-12-09T07:00:00", "batal", { from: at("2026-12-01T09:00:00") })] }); assert.ok(open().startsWith("A1-16-A"));

/* 5. deadline: rak yang sudah tertutup dari periode sebelumnya tidak ditagih lagi */
const week1 = ["A1-16-A", "A1-17-A", "A1-18-A"].map((r) => entry(r, "2026-12-01T09:00:00"));
NOW = at("2026-12-08T08:00:00"); setup({ log: week1 });
let s = status(); assert.deepEqual([s.n, s.T, s.A, s.st], [5, 2, 0, "ns"], "minggu 2: target = 2 rak tersisa");
setup({ log: [...week1, entry("A1-19-A", "2026-12-08T07:00:00"), entry("B1-01-A", "2026-12-08T07:30:00")] }); s = status(); assert.deepEqual([s.T, s.A, s.st, s.left], [2, 2, "ok", 0]);
/* semua sudah selesai minggu lalu: tidak ada peringatan palsu, ringkasan 100% selesai */
const all = RACKS.map((r) => entry(r, "2026-12-01T09:00:00"));
NOW = at("2026-12-13T20:00:00"); setup({ log: all }); s = status(); assert.deepEqual([s.T, s.A, s.st], [0, 0, "ok"]);
assert.equal(A.alerts("p_a").length, 0, "tanpa peringatan"); let sm = A.summary(A.D.conf.sched[0]); assert.deepEqual([sm.pc, sm.all.st], [100, "ok"]);
/* target jumlah per hari: dihitung dari yang dikerjakan hari itu, dibatasi rak terbuka */
NOW = at("2026-12-02T10:00:00"); setup({ freq: "harian", target: { mode: "rak", val: 2 }, log: week1 }); s = status(); assert.deepEqual([s.T, s.A, s.st], [2, 0, "ns"]);
setup({ freq: "harian", target: { mode: "rak", val: 4 }, log: week1 }); assert.equal(status().T, 2);
/* periode lalu yang memang tidak tercapai tetap tercatat */
NOW = at("2026-12-08T08:00:00"); setup({ log: week1 }); const m = A.missed(A.D.conf.sched[0], "p_a"); assert.deepEqual([m.T, m.A], [5, 3]);
/* setelah putaran baru, target kembali penuh */
NOW = at("2026-12-14T08:00:00"); setup({ log: all, resets: { A1: [at("2026-12-14T07:00:00")], B1: [at("2026-12-14T07:00:00")] } }); assert.deepEqual([status().T, open()], [5, RACKS.join(" ")]);

/* 6. normalize: resets disaring; field baru tidak muncul bila tidak dipakai */
let k = setup(); assert.ok(!("reopen" in k) && k.areas.every((a) => !("resets" in a)));
k = setup({ resets: { A1: [30, "x", -1, null, 10] }, reopen: "cycle" }); assert.deepEqual(J(k.areas[0].resets), [10, 30]); assert.equal(k.reopen, "cycle");
assert.equal(setup({ reopen: "constructor" }).reopen, undefined);
console.log("Tes putaran SO LULUS");

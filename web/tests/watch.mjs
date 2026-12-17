/* Tes Pantauan area (docs/PANTAUAN.md): status, kemajuan sejak tanggal mulai, batas tanggal, normalisasi konfigurasi, peringatan. Node + vm. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const bundle = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "tests/logic-entry.ts")], bundle: true, write: false, format: "iife", globalName: "APP" }).outputFiles[0].text;
const mk = () => { const store = {}; const c = { console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, crypto, TextEncoder, TextDecoder, Uint8Array, navigator: { onLine: true }, performance, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) }, matchMedia: () => ({ matches: false }), window: {}, addEventListener() {}, document: { getElementById: () => null, addEventListener() {}, querySelectorAll: () => [], hidden: false }, location: { search: "", protocol: "http:" }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; c.globalThis = c; vm.createContext(c); vm.runInContext(bundle + ";globalThis.APP=APP", c); return c.APP; };
const J = (x) => JSON.parse(JSON.stringify(x)), person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
let n = 0; const ok = (m) => { n++; console.log("  ✓ " + m); };
const setup = (watch, extra = {}) => { const A = mk(); A.D.conf = A.defaultConf(); A.D.conf.areas = ["A1", "A2"].map((code) => ({ code, master: 0, pic: "p_a", active: true, moves: [] })); A.D.conf.people = [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")]; A.D.who = "p_adm";
  A.D.conf.watch = watch; Object.assign(A.D.conf, extra); A.D.racks = Object.fromEntries([["A1-01-A", "A1"], ["A1-02-A", "A1"], ["A1-03-A", "A1"], ["A1-04-A", "A1"], ["A2-01-A", "A2"]].map(([c, a]) => [c, { area: a, status: "", items: [{ s: "1", n: "x", q: 5 }] }])); return A; };
const W = (o) => ({ id: "w1", area: "A1", start: plus(-3), due: plus(4), note: "", active: true, closed: "", by: "Boss", ...o });
const done = (A, rack, at = new Date()) => A.D.log.push({ id: "e" + Math.random(), t: at.toISOString(), a: "ok", rack, area: rack.slice(0, 2), pic: "p_a", name: "Andi", type: "stock", rows: [] });

/* ---- normalisasi ---- */
{ const A = mk(); const base = J(A.defaultConf());
  assert.deepEqual([J(A.defaultConf().watch), A.defaultConf().watchDays, A.defaultConf().watchWarn], [[], 7, 1]); ok("bawaan: tanpa pantauan, durasi 7 hari, ingatkan 1 hari sebelumnya");
  const n = (o) => J(A.normalize({ ...base, ...o }));
  assert.deepEqual([n({}).watchDays, n({ watchDays: 0 }).watchDays, n({ watchDays: 999 }).watchDays, n({ watchDays: "10" }).watchDays, n({ watchDays: "abc" }).watchDays], [7, 7, 60, 10, 7]); ok("durasi bawaan: 1–60, selain itu kembali 7");
  assert.deepEqual([n({ watchWarn: 0 }).watchWarn, n({ watchWarn: 99 }).watchWarn, n({ watchWarn: -3 }).watchWarn, n({}).watchWarn, n({ watchWarn: null }).watchWarn, n({ watchWarn: "" }).watchWarn], [0, 14, 0, 1, 1, 1]); ok("peringatan: 0 (tanpa pengingat) diterima, maksimum 14, kosong = 1");
  const ws = n({ watch: [W({}), W({ id: "w1" }), W({ id: "w2", area: "zz!" }), W({ id: "w3", due: plus(-9) }), W({ id: "w4", start: "bukan" }), null, W({ id: "w5", note: "x".repeat(300) }), W({ id: "bad id" })] }).watch;
  assert.deepEqual(ws.map((w) => w.id), ["w1", "w5"]); assert.equal(ws[1].note.length, 120); ok("pantauan rusak dibuang: id kembar, area/tanggal tidak valid, deadline < mulai; catatan dipotong 120"); }

/* ---- status & kemajuan ---- */
{ let A = setup([W({})]); let e = A.watchRows()[0];
  assert.deepEqual([e.T, e.A, e.pct, e.left, e.st], [4, 0, 0, 4, "ns"]); ok("belum ada rak selesai: 0/4, status 'ns'");
  done(A, "A1-01-A"); done(A, "A1-02-A"); e = A.watchRows()[0]; assert.deepEqual([e.A, e.pct, e.left, e.st], [2, 50, 2, "ip"]); ok("2 dari 4 rak selesai: 50%, berjalan");
  done(A, "A2-01-A"); assert.equal(A.watchRows()[0].A, 2, "rak area lain tidak ikut dihitung"); ok("rak area lain tidak dihitung");
  done(A, "A1-03-A"); done(A, "A1-04-A"); e = A.watchRows()[0]; assert.deepEqual([e.A, e.st], [4, "ok"]); ok("semua rak selesai: status selesai"); }
{ const A = setup([W({ start: plus(0) })]); done(A, "A1-01-A", new Date(Date.now() - 2 * 864e5)); assert.equal(A.watchRows()[0].A, 0); ok("SO sebelum tanggal mulai tidak dihitung");
  const B = setup([W({ start: plus(0) })]); const d0 = new Date(); d0.setHours(0, 0, 1, 0); done(B, "A1-01-A", d0); assert.equal(B.watchRows()[0].A, 1); ok("SO pada hari mulai (setelah 00:00) dihitung"); }
{ let e = setup([W({ due: plus(-1) })]).watchRows()[0]; assert.equal(e.st, "od"); ok("deadline kemarin dan belum selesai: lewat deadline");
  const A = setup([W({ due: ymd(new Date()) })]); e = A.watchRows()[0]; assert.equal(e.st, "ns"); assert.ok(e.ms > 0 && e.ms < 864e5); ok("deadline hari ini berlaku sampai 23:59 (belum lewat)");
  assert.equal(setup([W({ start: plus(2), due: plus(9) })]).watchRows()[0].st, "soon"); ok("mulai besok: belum mulai");
  assert.equal(setup([W({ active: false })]).watchRows()[0].st, "stop"); ok("dihentikan: status stop");
  assert.equal(setup([W({ area: "A2" })], {}).watchRows()[0].T, 1); ok("jumlah rak = rak aktif area itu"); }
{ const A = setup([W({ id: "a", area: "A1", due: plus(5) }), W({ id: "b", area: "A2", due: plus(-2) }), W({ id: "c", area: "A1", active: false })]); assert.deepEqual(A.watchRows().map((e) => e.w.id), ["b", "a", "c"]); assert.equal(A.watchRows(Date.now(), true).length, 2); ok("urutan: lewat deadline, lalu terdekat; dihentikan terakhir; onlyActive menyaring"); }

/* ---- peringatan ---- */
{ const msg = (A, pid) => A.alerts(pid).filter((a) => a.k.startsWith("watch")).map((a) => a.text);
  let A = setup([W({ due: plus(-1) })]); assert.match(msg(A)[0], /^Andi: Pantauan area A1 MELEWATI deadline .*Kurang 4 rak\.$/); assert.match(msg(A, "p_a")[0], /^Pantauan area A1 MELEWATI/); assert.equal(msg(A, "p_lain").length, 0); ok("lewat deadline: Admin melihat dengan nama PIC, PIC melihat miliknya, PIC lain tidak");
  A = setup([W({ due: plus(1) })], { watchWarn: 3 }); assert.match(msg(A)[0], /mendekati deadline/); ok("H-1 dengan pengingat 3 hari: peringatan 'mendekati'");
  A = setup([W({ due: plus(6) })], { watchWarn: 3 }); assert.equal(msg(A).length, 0); ok("masih 6 hari dengan pengingat 3 hari: belum ada peringatan");
  A = setup([W({ due: plus(1) })], { watchWarn: 0 }); assert.equal(msg(A).length, 0); ok("pengingat 0: tanpa peringatan 'mendekati'");
  A = setup([W({ due: plus(-1), active: false })]); assert.equal(msg(A).length, 0); ok("pantauan dihentikan: tanpa peringatan");
  A = setup([W({ due: plus(-1) })]); ["A1-01-A", "A1-02-A", "A1-03-A", "A1-04-A"].forEach((r) => done(A, r)); assert.equal(msg(A).length, 0); ok("semua rak selesai: tanpa peringatan"); }
console.log(`Tes pantauan LULUS (${n} pemeriksaan)`);

/* Tes Import Informasi Rak (Admin): pembacaan file (pemisah, encoding, sheet, judul kolom), proses (nama barang, area nonaktif, pengaman
   pemangkasan), dan sinkron antar perangkat (jam meleset, unggahan terputus, perangkat basi). Node + vm, tanpa browser. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const bundle = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "tests/logic-entry.ts")], bundle: true, write: false, format: "iife", globalName: "APP" }).outputFiles[0].text;
const mk = () => { const store = {}; const c = { console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, crypto, TextEncoder, TextDecoder, Uint8Array, navigator: { onLine: true }, performance, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) }, matchMedia: () => ({ matches: false }), window: {}, addEventListener() {}, document: { getElementById: () => null, addEventListener() {}, querySelectorAll: () => [], hidden: false }, location: { search: "", protocol: "http:" }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; c.globalThis = c; vm.createContext(c); vm.runInContext(bundle + ";globalThis.APP=APP", c); c.APP.__c = c; return c.APP; };
const J = (x) => JSON.parse(JSON.stringify(x)), person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const setup = (areas) => { const A = mk(); A.D.conf = A.defaultConf(); A.D.conf.areas = areas.map((code) => ({ code, master: 0, pic: "p_a", active: true, moves: [] })); A.D.conf.people = [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")]; A.D.who = "p_adm"; return A; };
const tick = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
let n = 0; const ok = (m) => { n++; console.log("  ✓ " + m); };

/* ---------- 1. pemisah CSV/TSV ---------- */
{ const A = mk(), hdr = (rows) => rows.find((r) => r.includes("Rak"));
  assert.deepEqual(J(hdr(A.txt("LAPORAN INFORMASI RAK\nRak;Area;Kode Item;Onhand\nA1-01-A;A1;1001;10\n"))), ["Rak", "Area", "Kode Item", "Onhand"]); ok("CSV titik-koma dengan baris judul di atas");
  assert.deepEqual(J(hdr(A.txt("Informasi Rak 30/11\nRak\tArea\tKode Item\tOnhand\nA1-01-A\tA1\t1001\t10\n"))), ["Rak", "Area", "Kode Item", "Onhand"]); ok("TSV (tempel Excel) dengan baris judul di atas");
  assert.deepEqual(J(hdr(A.txt("sep=;\nRak;Area;Kode Item;Onhand\nA1;A1;1;2"))), ["Rak", "Area", "Kode Item", "Onhand"]); ok("baris 'sep=;' ala Excel");
  assert.deepEqual(J(A.txt("Rak\tNama\tOnhand\nA1-01\tPipa, PVC 3\"\t1,234.5\n")[1]), ["A1-01", "Pipa, PVC 3\"", "1,234.5"]); ok("TSV: koma di nama/angka bukan pemisah");
  assert.deepEqual(J(A.txt('Rak,Nama\nA1,"Lem; Pipa ""X"""\n')[1]), ["A1", 'Lem; Pipa "X"']); ok("CSV: kutip, titik-koma, dan kutip ganda di dalam field"); }
/* ---------- 2. encoding ---------- */
{ const A = mk(), teks = "Rak\tNama Item\tOnhand\nA1-01-A\tKabel NYM 2×1,5 mm²\t10\n", enc = (s, e) => new Uint8Array(Buffer.from(s, e));
  const bomLE = new Uint8Array([0xff, 0xfe, ...enc(teks, "utf16le")]);
  assert.equal(A.decodeText(bomLE), teks); ok("UTF-16 LE + BOM (Excel 'Unicode Text')");
  assert.equal(A.decodeText(enc(teks, "utf16le")), teks); ok("UTF-16 LE tanpa BOM");
  assert.equal(A.decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...enc(teks, "utf8")])).replace(/^\uFEFF/, ""), teks); ok("UTF-8 + BOM");
  assert.equal(A.decodeText(enc(teks, "utf8")), teks); ok("UTF-8 polos (× dan ² utuh)");
  assert.equal(A.decodeText(enc(teks.replace("×", "x").replace("²", "2") + "é", "latin1")).slice(-1), "é"); ok("Windows-1252 (byte non-UTF-8) tidak rusak"); }
/* ---------- 3. judul kolom ---------- */
{ const A = mk(); const ix = (h) => J(A.columns(h));
  let c = ix(["Rak", "Area", "Nama Gudang", "Kode Item", "Nama Item", "Onhand"]); assert.equal(c.nm, 4, "Nama Item, bukan Nama Gudang"); ok("'Nama Gudang' tidak lagi dipakai sebagai nama barang");
  c = ix(["Rak", "Nama Area", "Nama", "Kode Item", "Onhand"]); assert.equal(c.nm, 2); ok("kolom 'Nama' polos dipakai bila tak ada 'Nama Item'");
  c = ix(["Kode Rak", "Kode Area", "Kode Barang", "Nama Barang", "Qty Onhand"]); assert.deepEqual([c.rak, c.ar, c.kd, c.nm, c.oh], [0, 1, 2, 3, 4]); ok("sebutan 'Kode Rak', 'Kode Barang', 'Nama Barang', 'Qty Onhand'");
  c = ix(["RAK", " Kode_Item ", "Nama\u00a0Item", "ON HAND"]); assert.deepEqual([c.rak, c.kd, c.nm, c.oh], [0, 1, 2, 3]); ok("huruf besar, underscore, dan NBSP");
  c = ix(["Rak", "Kode Item", "Qty Booking", "Onhand"]); assert.equal(c.oh, 3); ok("'Qty Booking' tidak dianggap Onhand");
  assert.equal(A.locate([["Judul"], ["Rak", "Kode Item"], ["Rak", "Kode Item", "Onhand"]]).hi, 2); ok("baris judul = yang lengkap (Rak + Kode Item + Onhand)");
  assert.equal(A.locate([["a"], ["b"]]), null); ok("tanpa kolom Rak = null (pesan galat tepat)"); }
/* ---------- 4. sheet ---------- */
{ const A = mk(); const sh = { Ringkasan: [["Laporan"], ["Total", 12]], Data: [["Rak", "Kode Item", "Onhand"], ["A1", "1", 2]], Lain: [["Rak", "Kode Item", "Onhand"], ["B1", "9", 9]] };
  assert.equal(J(A.pickSheet(Object.keys(sh), (k) => sh[k]))[1][0], "A1"); ok("sheet pertama bukan data: memakai sheet yang berisi tabel Informasi Rak");
  assert.equal(J(A.pickSheet(["X"], () => [["kosong"]]))[0][0], "kosong"); ok("tak ada sheet yang cocok: sheet pertama (galat jelas)"); }
/* ---------- 5. proses ---------- */
const ROWS = (n, tag, area = "A1") => [["Rak", "Area", "Kode Item", "Onhand"], ...Array.from({ length: n }, (_, i) => [`${area}-${String(i + 1).padStart(2, "0")}-A`, area, `${tag}${i}`, "10"])];
{ const A = setup(["A1"]); A.proc([["Rak", "Area", "Nama Gudang", "Kode Item", "Nama Item", "Onhand"], ["A1-01-A", "A1", "GUDANG PUSAT", "1001", "Pipa PVC", "10"]]);
  assert.equal(A.D.racks["A1-01-A"].items[0].n, "Pipa PVC"); assert.equal(A.D.names["1001"], "Pipa PVC"); ok("nama barang benar (bukan nama gudang) di rak dan di D.names"); }
{ const A = setup(["A1", "A2"]); A.D.conf.areas[1].active = false; A.proc([["Rak", "Area", "Kode Item", "Onhand"], ["A2-01-A", "A2", "1001", "10"]]);
  assert.match(A.S.msg, /nonaktif/); assert.doesNotMatch(A.S.msg, /di luar area tugasmu/); ok("area nonaktif: pesan tepat, bukan 'di luar area tugasmu'"); }
{ const A = setup(["A1"]); A.proc(ROWS(20, "a")); const P = (rows) => A.parseRack(rows);
  assert.equal(A.dropPlan(P(ROWS(20, "b"))).length, 0, "import ulang sama besar: tanpa peringatan");
  assert.equal(A.dropPlan(P(ROWS(15, "b"))).length, 0, "susut 25% (< 30%): tanpa peringatan");
  const d = J(A.dropPlan(P(ROWS(3, "b")))); assert.deepEqual(d, [{ a: "A1", now: 20, baru: 3 }]); ok("pengaman: 20 → 3 rak diminta konfirmasi; 20 → 20 dan 20 → 15 tidak");
  const before = JSON.stringify(A.D.racks); A.parseRack(ROWS(3, "c")); assert.equal(JSON.stringify(A.D.racks), before, "parseRack tidak mengubah data"); ok("parseRack murni (tidak mengubah data)");
  assert.equal(J(A.dropPlan(setup(["A1"]).parseRack ? P(ROWS(25, "z")) : null)).length, 0); ok("area yang membesar: tanpa peringatan"); }
/* ---------- 6. sinkron antar perangkat ---------- */
const mkDb = () => { const m = new Map(); return { m, doc: (p) => ({ set: async (d) => { m.set(p, JSON.parse(JSON.stringify(d))); }, get: async () => ({ exists: m.has(p), data: () => m.get(p) }) }), snap: () => ({ docs: [...m.entries()].filter(([k]) => k.startsWith("so_racks/")).map(([k, v]) => ({ id: k.slice(9), data: () => v })), metadata: { fromCache: false } }) }; };
const dev = (db) => { const A = setup(["A1"]); A.R.db = db; A.R.cfgSeen = true; A.R.connected = true; return A; };
const skew = (A, ms) => vm.runInContext(`var __rn = globalThis.__rn || Date.now; globalThis.__rn = __rn; Date.now = () => __rn() + (${ms})`, A.__c);
{ const db = mkDb(), A = dev(db), B = dev(db);
  A.proc(ROWS(3, "v1")); await tick(); B.onRacks(db.snap()); assert.equal(Object.keys(B.D.racks).length, 3);
  skew(B, -2 * 3600e3); B.proc(ROWS(5, "v2")); await tick(); skew(B, 0);
  assert.ok(B.D.rackUpd.A1 > A.D.rackUpd.A1, "versi import > versi yang sudah diterima walau jam B tertinggal 2 jam");
  A.onRacks(db.snap()); assert.equal(Object.keys(A.D.racks).length, 5); ok("jam HP tertinggal 2 jam: hasil import tetap sampai ke perangkat lain"); }
const BESAR = (A, n) => { A.D.racks = {}; for (let i = 0; i < n; i++) A.D.racks[`A1-${String(i).padStart(4, "0")}-A`] = { area: "A1", status: "", items: Array.from({ length: 5 }, (_, j) => ({ s: `S${i}-${j}`, n: "Barang contoh dengan nama yang cukup panjang " + i, q: 9, ag: null, sg: "", bs: 0, bm: 0 })) }; };
{ /* unggahan terputus di tengah: penerima menunggu (tidak menerima data setengah), pemilik memperbaiki saat aplikasi dibuka lagi */
  const db = mkDb(), A = dev(db); BESAR(A, 1200); A.D.rackUpd.A1 = 10; A.uploadArea("A1", true); await tick();
  const keys = [...db.m.keys()].filter((k) => k.startsWith("so_racks/A1_")).sort(); assert.ok(keys.length > 2); keys.slice(1).forEach((k) => db.m.delete(k)); /* hanya potongan 0 yang sempat tertulis */
  const C = dev(db); C.onRacks(db.snap()); assert.equal(Object.keys(C.D.racks).length, 0, "set setengah jadi tidak diterima");
  const A2 = dev(db); A2.D.racks = JSON.parse(JSON.stringify(A.D.racks)); A2.D.rackUpd.A1 = 10; /* pemilik membuka aplikasi lagi */
  A2.onRacks(db.snap()); await tick(); const D2 = dev(db); D2.onRacks(db.snap()); assert.equal(Object.keys(D2.D.racks).length, 1200); ok("unggahan terputus: tidak diterima setengah-setengah; pemilik melengkapinya saat aplikasi dibuka lagi"); }
{ const db = mkDb(), A = dev(db), B = dev(db); A.proc(ROWS(4, "v1")); await tick(); B.onRacks(db.snap());
  const basi = dev(db); basi.D.racks = JSON.parse(JSON.stringify(B.D.racks)); basi.D.rackUpd.A1 = 5; /* perangkat basi: versi lokal jauh lebih lama */
  A.proc(ROWS(6, "v2")); await tick(); const tersimpan = db.m.get("so_racks/A1_0").upd;
  basi.uploadArea("A1"); await tick(); assert.equal(db.m.get("so_racks/A1_0").upd, tersimpan, "pengiriman biasa dari perangkat basi tidak menimpa"); ok("perangkat basi (tanpa force) tidak menimpa versi yang lebih baru di server"); }
{ const db = mkDb(), A = dev(db); A.proc(ROWS(4, "v1")); await tick(); const v1 = db.m.get("so_racks/A1_0").upd;
  const B = dev(db); B.D.racks = JSON.parse(JSON.stringify(A.D.racks)); B.D.rackUpd.A1 = 1; B.D.racks["A1-09-A"] = { area: "A1", status: "", items: [] };
  B.uploadArea("A1", true); await tick(); assert.ok(db.m.get("so_racks/A1_0").upd > v1); const C = dev(db); C.onRacks(db.snap()); assert.ok(C.D.racks["A1-09-A"]); ok("penggantian disengaja (force) menang atas versi server dengan menaikkan versi"); }
{ const db = mkDb(), A = dev(db); A.proc(ROWS(3, "v1")); await tick(); const u = db.m.get("so_racks/A1_0").upd;
  A.uploadArea("A1"); await tick(); assert.equal(db.m.get("so_racks/A1_0").upd, u); ok("kirim ulang (versi sama) tidak menaikkan versi: tidak memicu unduh ulang di perangkat lain"); }
{ const db = mkDb(), A = dev(db); A.D.racks = {}; for (let i = 0; i < 1200; i++) A.D.racks[`A1-${String(i).padStart(4, "0")}-A`] = { area: "A1", status: "", items: Array.from({ length: 5 }, (_, j) => ({ s: `S${i}-${j}`, n: "Barang contoh dengan nama yang cukup panjang " + i, q: 9, ag: null, sg: "", bs: 0, bm: 0 })) };
  A.D.rackUpd.A1 = 10; A.uploadArea("A1", true); await tick(); const parts = [...db.m.keys()].filter((k) => k.startsWith("so_racks/A1_")).length; assert.ok(parts > 1, "area besar terbagi beberapa dokumen");
  const C = dev(db); C.onRacks(db.snap()); assert.equal(Object.keys(C.D.racks).length, 1200); ok(`area besar (1.200 rak) terbagi ${parts} dokumen dan diterima utuh`); }
console.log(`Tes import LULUS (${n} pemeriksaan)`);

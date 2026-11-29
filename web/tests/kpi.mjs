/* Tes KPI akurasi (Kesesuaian Item, Stock per Bin). Modul domain/kpi.ts murni, dibundel langsung dengan esbuild. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const out = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "src/domain/kpi.ts")], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
const m = { exports: {} }; new Function("module", "exports", "require", out)(m, m.exports, require);
const { itemOk, binOk, pct, tone, areaKpi, sumKpi, KPI_TARGET, KPI_WARN } = m.exports;
const row = (sys, act, x = 0) => ({ sku: "S", name: "n", sys, act, x });
const ent = (...rows) => ({ e: { id: "i", t: "2026-11-28T00:00:00Z", a: "ok", rack: "r", area: "A", pic: "p", name: "p", type: "stock", rows }, first: 0 });

/* Kesesuaian Item: keberadaan item, bukan jumlah */
assert.equal(itemOk(row(10, 10)), true, "qty sama = sesuai");
assert.equal(itemOk(row(10, 7)), true, "qty beda tapi item ada = item sesuai");
assert.equal(itemOk(row(10, 0)), false, "item sistem tidak ditemukan = tidak sesuai");
assert.equal(itemOk(row(0, 4, 1)), false, "item asing (di luar sistem) = tidak sesuai");
assert.equal(itemOk(row(0, 3)), false, "sistem 0 tapi ada fisik = tidak sesuai");
assert.equal(itemOk(row(0, 0)), true, "sistem 0 dan fisik 0 = sesuai");
assert.equal(itemOk(row("5", "5")), true, "angka berbentuk teks ditangani");
/* Stock per Bin: semua jumlah harus sama persis */
assert.equal(binOk(ent(row(5, 5), row(2, 2)).e), true);
assert.equal(binOk(ent(row(5, 5), row(2, 1)).e), false);
assert.equal(binOk(ent(row(0, 0, 1)).e), false, "item asing menggagalkan bin");
assert.equal(binOk(ent().e), true, "bin tanpa baris = akurat");
/* Konsisten dengan definisi selisih yang sudah ada (hasDif = dq>0 || ada x) */
const hasDif = (e) => e.rows.reduce((s, x) => s + Math.abs((+x.act || 0) - (+x.sys || 0)), 0) > 0 || e.rows.some((x) => x.x);
let seed = 7; const rnd = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
for (let i = 0; i < 3000; i++) { const rows = Array.from({ length: rnd(5) }, () => { const s = rnd(4), x = rnd(5) === 0 ? 1 : 0; return row(x ? 0 : s, rnd(4), x); }); assert.equal(binOk({ rows }), !hasDif({ rows }), "binOk == !hasDif"); }
/* Persen: dibulatkan ke bawah 1 desimal, tanpa data = null */
assert.equal(pct(2, 3), 66.6); assert.equal(pct(997, 1000), 99.7); assert.equal(pct(1999, 2000), 99.9, "99.95 tidak boleh jadi 100"); assert.equal(pct(5, 5), 100); assert.equal(pct(0, 4), 0); assert.equal(pct(0, 0), null);
/* Ambang warna */
assert.equal(KPI_TARGET, 98); assert.equal(KPI_WARN, 95);
for (const [p, t] of [[100, "ok"], [98, "ok"], [97.9, "wa"], [95, "wa"], [94.9, "er"], [0, "er"], [null, "none"]]) assert.equal(tone(p), t, `tone(${p})`);
/* Agregasi per area: hanya rak selesai yang dihitung */
const done = { "A-1": ent(row(5, 5), row(3, 3)), "A-2": ent(row(5, 4), row(3, 0)), "A-10": ent(row(0, 2, 1)) };
const k = areaKpi(["A-1", "A-2", "A-10", "A-3"], done);
assert.deepEqual({ racks: k.racks, done: k.done, bins: k.bins, binOk: k.binOk, lines: k.lines, lineOk: k.lineOk }, { racks: 4, done: 3, bins: 3, binOk: 1, lines: 5, lineOk: 3 });
assert.deepEqual(k.diff, ["A-2", "A-10"], "daftar bin selisih terurut natural");
const e0 = areaKpi(["B-1"], {}); assert.equal(e0.done, 0); assert.equal(pct(e0.binOk, e0.bins), null, "area belum SO = tanpa persen");
const s = sumKpi([k, e0, areaKpi(["C-1"], { "C-1": ent(row(1, 1)) })]);
assert.deepEqual({ racks: s.racks, done: s.done, bins: s.bins, binOk: s.binOk, lines: s.lines, lineOk: s.lineOk }, { racks: 6, done: 4, bins: 4, binOk: 2, lines: 6, lineOk: 4 });
console.log("Tes KPI LULUS");

/* ---- Persentase per rak terhadap total rak area (docs/KPI.md) ---- */
const { rackItemOk, verdict } = m.exports;
assert.equal(rackItemOk(ent(row(5, 2), row(3, 3)).e), true, "qty beda tidak membuat rak tidak sesuai item");
assert.equal(rackItemOk(ent(row(5, 5), row(3, 0)).e), false, "satu item hilang = rak tidak sesuai");
assert.equal(rackItemOk(ent(row(5, 5), row(0, 1, 1)).e), false, "satu item asing = rak tidak sesuai");
assert.equal(rackItemOk(ent().e), true, "rak kosong sesuai");
/* angka contoh: semua rak sudah dicek, semua qty beda (per bin 0%) */
for (const [area, good, bad, itemPct] of [["M", 10, 13, 43.4], ["E", 21, 23, 47.7], ["H", 24, 26, 48]]) {
  const codes = Array.from({ length: good + bad }, (_, i) => `${area}-${i + 1}`), dm = Object.fromEntries(codes.map((c, i) => [c, i < good ? ent(row(9, 8)) : ent(row(9, 0))]));
  const a = areaKpi(codes, dm, good + bad);
  assert.deepEqual([a.total, a.done, a.itemOk, a.done - a.itemOk, a.binOk], [good + bad, good + bad, good, bad, 0], area);
  assert.equal(verdict(a.itemOk, a.done, a.total).p, itemPct, `${area} item`); assert.equal(verdict(a.binOk, a.done, a.total).p, 0, `${area} bin`);
}
/* pembagi = total rak area: master dipakai bila data kurang; data dipakai bila melebihi master */
const part = areaKpi(["A-1", "A-2"], { "A-1": ent(row(1, 1)) }, 10);
assert.deepEqual([part.total, part.racks, part.done, part.itemOk], [10, 2, 1, 1]);
assert.equal(areaKpi(["A-1", "A-2", "A-3"], {}, 2).total, 3, "data > master: tidak boleh lebih dari 100%");
assert.equal(areaKpi(["A-1"], {}, 0).total, 1, "tanpa master memakai data");
assert.equal(sumKpi([part, areaKpi([], {}, 5)]).total, 15);
/* status: belum ada rak = tanpa angka; sementara = merah/kuning hanya bila target sudah mustahil */
assert.deepEqual(verdict(0, 0, 10), { p: null, tone: "none", wait: 10 });
assert.deepEqual(verdict(1, 1, 10), { p: 10, tone: "none", wait: 9 }, "semua sejauh ini sesuai: belum divonis");
assert.equal(verdict(0, 1, 10).tone, "er", "maksimum 90%: sudah pasti di bawah 95");
assert.equal(verdict(0, 3, 100).tone, "wa", "maksimum 97%: waspada");
assert.equal(verdict(98, 100, 100).tone, "ok"); assert.equal(verdict(96, 100, 100).tone, "wa"); assert.equal(verdict(10, 23, 23).tone, "er");
console.log("Tes persentase per area LULUS");

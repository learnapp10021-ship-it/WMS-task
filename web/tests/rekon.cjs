/* Tes logika Pra RO (impor/gabung) dan rekonsiliasi (port logika Clearing). Jalankan: node tests/rekon.cjs */
const { build } = require("esbuild"), assert = require("node:assert/strict"), path = require("node:path"), os = require("node:os");
(async () => {
  await build({ entryPoints: [path.join(__dirname, "../src/domain/rekon.ts"), path.join(__dirname, "../src/domain/pro.ts")], bundle: true, format: "cjs", outdir: os.tmpdir(), entryNames: "so_[name]_test" });
  const R = require(path.join(os.tmpdir(), "so_rekon_test.js")), P = require(path.join(os.tmpdir(), "so_pro_test.js"));
  const a = (key, kode, qty) => ({ key, kode, nama: "", qty, ref: key }), b = (key, kode, qty, row) => ({ key, kode, qty, tgl: null, row, unit: "" });
  const x = R.rekon([a("37333", "I1", 6), a("37334", "I2", 10), a("37335", "I3", 5), a("37341", "I7", 7), a("37343", "I9", 5), a("37344", "I9", 5), a("37337", "I5", 4), a("37304", "I6", 9), a("37340", "I8", 3)],
    [b("37333", "I1", 6, 2), b("37334", "I2", 1, 3), b("37335", "IX", 5, 4), b("037341", "I7", 7, 5), b("37343", "I9", 50, 6), b("37344", "I9", 50, 7), b("37303", "I6", 9, 8), b("37338", "I1", 1, 9)],
    { elsewhere: new Map([["37340", { h: "Ref", r: 12 }]]) });
  const k = (key) => [...x.ok, ...x.no, ...x.of].find((e) => e.key === key);
  assert.equal(k("37333").qd, false); assert.equal(k("37334").qd, true); assert.ok(R.analisa(k("37334")).join().includes("10×"));
  assert.equal(k("37335").idf, true); assert.equal(k("37341").lz, true); assert.ok(k("37343").conv && k("37343").conv.auto);
  assert.equal(k("37304").fx.to, "37303"); assert.equal(k("37337").k, "no"); assert.ok(k("37340").where); assert.equal(k("37338").k, "of");
  assert.equal(R.nearKey("12345", "12354"), true); assert.equal(R.qtyN("1.234,5"), 1234.5);
  const rows = [["No. Pra RO", "Source", "No. RO", "Progress", "Tgl. Butuh", "Qty", "Kode Item", "Nama Item"], ["", "", "", "", "", "", "", ""],
    ["37333", "EAM", "", "Proses Pricing", "2026-11-17", "6", "A1", "Cat"], ["37333", "EAM", "", "Proses Pricing", "2026-11-17", "2", "A2", "Kuas"]];
  const r = P.parsePro(rows); assert.equal(r.list.length, 1); assert.equal(r.list[0].items.length, 2); assert.equal(P.normDate("09/11/2026"), "2026-11-09");
  const m1 = P.mergePro([], r.list, "Admin"), n = JSON.parse(JSON.stringify(r.list)); n[0].prog = "Proses Buyer";
  const m2 = P.mergePro(m1.list, n, "Admin"); assert.equal(m2.stat.berubah, 1); assert.match(m2.list[0].log[1].text, /Proses Pricing → Proses Buyer/);
  console.log("Tes Pra RO dan rekonsiliasi LULUS");
})().catch((e) => { console.error(e); process.exit(1); });

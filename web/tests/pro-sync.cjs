/* Tes sinkron Pra RO ke data bersama dengan database tiruan (tanpa jaringan). Jalankan: node tests/pro-sync.cjs */
const { build } = require("esbuild"), assert = require("node:assert/strict"), path = require("node:path"), os = require("node:os");
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = mem(); globalThis.sessionStorage = mem(); globalThis.location = { search: "", href: "http://x/" };
globalThis.document = { baseURI: "http://x/" }; globalThis.window = globalThis;
(async () => {
  /* satu bundel agar state dipakai bersama */
  await build({ stdin: { contents: 'export * from "./src/store/pro.ts"; export { R } from "./src/store/state.ts";', resolveDir: path.join(__dirname, ".."), loader: "ts" }, bundle: true, format: "cjs", outfile: path.join(os.tmpdir(), "so_pro_sync.js") });
  const M = require(path.join(os.tmpdir(), "so_pro_sync.js")), docs = new Map(), subs = []; let fail = false;
  const db = { doc: (p) => ({ set: async (d) => { if (fail) throw new Error("offline"); docs.set(p, JSON.parse(JSON.stringify(d))); } }),
    collection: () => ({ onSnapshot: (cb) => { subs.push(cb); } }) };
  const snap = () => subs.forEach((cb) => cb({ docs: [...docs.entries()].map(([id, v]) => ({ id, data: () => v })) }));
  const mk = (no, upd, prog = "Proses Buyer") => ({ no, src: "EAM", ro: "", ref: "", dept: "", bu: "", site: "", dso: "", prog, urgent: "", pemohon: "", pengguna: "", butuh: "", akhir: "", ket: "", note: "", items: [], steps: [], manual: false, upd, log: [] });
  const tick = () => new Promise((r) => setTimeout(r, 5));
  assert.equal(M.proCloud(), false);
  M.PRO.list = [mk("A1", "2026-12-01T00:00:00.000Z"), mk("A/2", "2026-12-01T00:00:00.000Z")];
  M.R.sync.on = true; M.R.sync.state = "ok"; M.R.db = db; M.listenPro(db); snap(); await tick();
  assert.ok(docs.has("so_pro/A1") && docs.has("so_pro/A_2f2"), "data lokal terkirim saat pertama tersambung");
  docs.set("so_pro/A1", mk("A1", "2026-12-05T00:00:00.000Z", "Proses Selesai")); snap(); await tick();
  assert.equal(M.PRO.list.find((p) => p.no === "A1").prog, "Proses Selesai", "versi lebih baru dari bersama dipakai");
  docs.set("so_pro/A1", mk("A1", "2026-11-01T00:00:00.000Z", "Approval User")); snap(); await tick();
  assert.equal(M.PRO.list.find((p) => p.no === "A1").prog, "Proses Selesai", "versi lebih lama diabaikan");
  fail = true; M.PRO.list = M.PRO.list.map((p) => (p.no === "A1" ? { ...p, upd: "2026-12-06T00:00:00.000Z", prog: "X" } : p)); M.pushPending(); await tick();
  assert.equal(docs.get("so_pro/A1").prog, "Proses Selesai", "gagal kirim saat offline: belum berubah di bersama");
  fail = false; snap(); await tick();
  assert.equal(docs.get("so_pro/A1").prog, "X", "terkirim ulang setelah online");
  docs.set("so_pro/A_2f2", { no: "A/2", del: true, upd: "2026-12-07T00:00:00.000Z" }); snap(); await tick();
  assert.ok(!M.PRO.list.some((p) => p.no === "A/2"), "penghapusan dari admin lain berlaku");
  const saved = JSON.parse(localStorage.getItem("so_pro_v1")); assert.ok(saved.gone["A/2"], "nisan tersimpan di perangkat");
  console.log("Tes sinkron Pra RO LULUS"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

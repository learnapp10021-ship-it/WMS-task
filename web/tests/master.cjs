/* Tes koneksi master item ke Supabase (PostgREST ditiru): halaman paralel, Content-Range, TTL/cache, retry 503, data tidak lengkap, 401.
   Memakai build Vite (dist/) lewat server statis lokal. Butuh: npm run build, Playwright + Chromium. */
const { chromium } = require("playwright");
const http = require("node:http"), { readFileSync, existsSync } = require("node:fs");
const assert = require("node:assert/strict"), { resolve, extname } = require("node:path");
const DIST = resolve(__dirname, "../dist"), MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((q, r) => { const u = new URL(q.url, "http://x"); const f = resolve(DIST, "." + (u.pathname === "/" ? "/index.html" : u.pathname)); if (!f.startsWith(DIST) || !existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream" }); r.end(readFileSync(f)); });
const JWT = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from('{"role":"anon"}').toString("base64url")}.sig`, SEED = { conf: { areas: [], people: [{ id: "p", name: "Andi", role: "pic", active: true, pin: "", uid: "" }] }, racks: {}, names: {}, log: [] };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "content-range" };
/* mode: ok | flaky (503 sekali di offset 1000) | short (total dilaporkan 2500, halaman terakhir kosong) | deny (401) */
function mock(ctx, { total = 2500, mode = "ok", key = JWT } = {}) {
  const log = []; let failedOnce = false;
  ctx.route("**/supabase-config.json", (r) => r.fulfill({ contentType: "application/json", headers: { "cache-control": "no-store" }, body: JSON.stringify({ url: "https://proj.supabase.co", anonKey: key, table: "items_master" }) }));
  ctx.route("https://proj.supabase.co/**", (r) => {
    const rq = r.request(), u = new URL(rq.url()); if (rq.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const off = +u.searchParams.get("offset"), lim = +u.searchParams.get("limit"), h = rq.headers(); log.push({ off, lim, apikey: h.apikey, auth: h.authorization, prefer: h.prefer, path: u.pathname, order: u.searchParams.get("order") });
    if (mode === "deny") return r.fulfill({ status: 401, headers: CORS, body: "{}" });
    if (mode === "flaky" && off === 1000 && !failedOnce) { failedOnce = true; return r.fulfill({ status: 503, headers: CORS, body: "{}" }); }
    let n = Math.max(0, Math.min(lim, total - off)); if (mode === "short" && off >= 2000) n = 0;
    r.fulfill({ status: 200, headers: { ...CORS, "content-range": n ? `${off}-${off + n - 1}/${total}` : `*/${total}`, "content-type": "application/json" }, body: JSON.stringify(Array.from({ length: n }, (_, i) => ({ code: "ART" + String(off + i).padStart(6, "0"), name: "Item " + (off + i) }))) });
  });
  return log;
}
const open = async (browser, seed = {}) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), p = await ctx.newPage(); p.setDefaultTimeout(8000); const st = { ...SEED }; await p.addInitScript(([s, extra]) => { if (!localStorage.getItem("so_rak_v3")) { localStorage.setItem("so_rak_v3", JSON.stringify(s)); for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v); } }, [st, seed]); return { ctx, p }; };
const masterText = async (p, wait) => { if (await p.locator("#lg-user").count()) { await p.selectOption("#lg-user", { label: "Andi" }); await p.click("#lg-go"); } else await p.waitForSelector("#nav"); await p.click('#nav [data-tab="data"]'); await p.waitForSelector("#master"); await p.waitForFunction((w) => w.test(document.querySelector("#master").innerText), wait, { timeout: 12000 }).catch(() => {}); return p.locator("#master").innerText(); };
(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); const U = `http://localhost:${server.address().port}/`, browser = await chromium.launch(), ok = (m) => console.log("  ✓ " + m);
  /* 1. 2.500 item: 3 permintaan, header benar, total terverifikasi */
  { const { ctx, p } = await open(browser); const log = mock(ctx); await p.goto(U); await p.waitForSelector("#lg-user"); const t = await masterText(p, /2500 item/);
    assert.match(t, /2500 item · diperbarui/); assert.equal(log.length, 3, "3 halaman"); assert.deepEqual(log.map((x) => x.off).sort((a, b) => a - b), [0, 1000, 2000]); assert.ok(log.every((x) => x.lim === 1000 && x.apikey === JWT && x.auth === "Bearer " + JWT && x.path === "/rest/v1/items_master" && x.order === "code.asc"), "apikey+Bearer(JWT), limit 1000, urut code");
    assert.equal(log.find((x) => x.off === 0).prefer, "count=exact", "halaman 1 minta total"); ok("2500 item = 3 permintaan paralel, header apikey/Authorization/count benar");
    /* 2. buka ulang dalam TTL: tanpa permintaan baru */
    const before = log.length; await p.reload(); await p.waitForSelector("#nav"); await p.waitForTimeout(1200); assert.equal(log.length, before, "tanpa permintaan baru dalam 30 menit"); const t2 = await masterText(p, /2500 item/); assert.match(t2, /2500 item/); ok("buka ulang dalam TTL: 0 permintaan, 2500 item dari salinan lokal");
    /* "Muat ulang master" memaksa ambil baru */
    await p.getByRole("button", { name: "Muat ulang master" }).click(); await p.waitForFunction(() => /diperbarui/.test(document.querySelector("#master").innerText)); await p.waitForTimeout(800); assert.equal(log.length, before + 3, "muat ulang manual = ambil baru"); ok("'Muat ulang master' memaksa ambil data baru"); await ctx.close(); }
  /* kunci publishable: tanpa Authorization */
  { const { ctx, p } = await open(browser); const log = mock(ctx, { total: 10, key: "sb_publishable_abc" }); await p.goto(U); await p.waitForSelector("#lg-user"); await masterText(p, /10 item/); assert.ok(log.length === 1 && log[0].apikey === "sb_publishable_abc" && log[0].auth === undefined, "kunci baru: hanya apikey"); ok("kunci sb_publishable_: hanya header apikey (tanpa Bearer)"); await ctx.close(); }
  /* 3. 503 sekali → retry otomatis, hasil lengkap */
  { const { ctx, p } = await open(browser); const log = mock(ctx, { mode: "flaky" }); await p.goto(U); await p.waitForSelector("#lg-user"); const t = await masterText(p, /2500 item/); assert.match(t, /2500 item/); assert.equal(log.filter((x) => x.off === 1000).length, 2, "offset 1000 dicoba 2x"); ok("503 sementara → retry otomatis → 2500 item lengkap"); await ctx.close(); }
  /* 4. data tidak lengkap: salinan lama dipertahankan, tidak diganti data terpotong */
  { const old = JSON.stringify({ t: Date.now() - 3 * 3600e3, items: [["OLD1", "Barang lama 1"], ["OLD2", "Barang lama 2"]] });
    const { ctx, p } = await open(browser, { so_master_v1: old }); mock(ctx, { mode: "short" }); await p.goto(U); await p.waitForSelector("#lg-user"); const t = await masterText(p, /Gagal memuat master/);
    assert.match(t, /Gagal memuat master: data belum lengkap/); assert.match(t, /Memakai salinan terakhir \(2 item\)/); ok("data terpotong ditolak; salinan lama (2 item) tetap dipakai"); await ctx.close(); }
  /* 5. kunci/RLS salah → pesan jelas, tanpa retry berulang */
  { const { ctx, p } = await open(browser); const log = mock(ctx, { mode: "deny" }); await p.goto(U); await p.waitForSelector("#lg-user"); const t = await masterText(p, /Gagal memuat master/); assert.match(t, /akses ditolak/); assert.equal(log.length, 1, "401 tidak diulang"); ok("401 → 'akses ditolak (cek kunci dan kebijakan RLS)', tidak diulang"); await ctx.close(); }
  await browser.close(); server.close(); console.log("Tes master Supabase LULUS");
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

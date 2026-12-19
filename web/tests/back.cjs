/* Tes tombol Kembali (browser back / gestur Android-iOS): menutup dialog → panel → drawer satu per satu, dan baru keluar dari aplikasi di layar utama.
   Memakai data lokal berisi 1 pantauan (Admin). Butuh build:offline + Playwright. */
const { chromium } = require("playwright"); const fs = require("fs"), assert = require("node:assert/strict"), path = require("path");
const HTML = fs.readFileSync(path.resolve(__dirname, "../dist-offline/index.html"), "utf8"), APP = "https://app.test/";
const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const SEED = { conf: { areas: [{ code: "A1", master: 0, pic: "p_a", active: true, moves: [] }, { code: "A2", master: 0, pic: "p_a", active: true, moves: [] }], people: [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")], watch: [{ id: "w1", area: "A1", start: plus(-1), due: plus(6), note: "", active: true, closed: "", by: "Boss" }] }, racks: { "A1-01-A": { area: "A1", status: "", items: [{ s: "1", n: "x", q: 5 }] } }, names: {}, rackUpd: { A1: 1 }, log: [] };
(async () => {
  const b = await chromium.launch(), ok = (m) => console.log("  ✓ " + m);
  const open = async (w = 390, h = 844) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 }), p = await ctx.newPage(); p.setDefaultTimeout(6000); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript((s) => { try { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); } catch { /* about:blank setelah keluar dari aplikasi */ } }, SEED);
    await p.route("**/*", (r) => r.request().url() === APP ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto(APP); await p.selectOption("#lg-user", { label: "Boss" }); await p.click("#lg-go"); await p.waitForSelector("#nav"); await p.waitForTimeout(300); return { ctx, p, errs }; };
  const back = async (p) => { await p.goBack().catch(() => {}); await p.waitForTimeout(450); };
  const inApp = (p) => p.url() === APP, drawer = (p) => p.locator("#drawer").count(), sheet = (p) => p.locator("#shc").count(), dlg = (p) => p.locator('[data-dlg="yes"]').count();
  const menu = async (p) => { await p.click('header [data-act="menu"]'); await p.waitForSelector("#drawer"); await p.waitForTimeout(250); };
  const toPantauan = async (p) => { await menu(p); await p.locator('#drawer [data-tab="eye"]').click(); await p.waitForSelector('[data-watch="A1"]'); await p.waitForTimeout(350); };

  /* 1. drawer */
  { const { ctx, p } = await open(); await menu(p); assert.equal(await drawer(p), 1); await back(p); assert.equal(await drawer(p), 0); assert.ok(inApp(p)); ok("drawer terbuka: Kembali menutup drawer, tetap di aplikasi");
    await back(p); assert.ok(!inApp(p)); ok("Kembali lagi di layar utama: keluar dari aplikasi (perilaku biasa)"); await ctx.close(); }
  /* 2. dialog di atas panel di atas halaman */
  { const { ctx, p, errs } = await open(); await toPantauan(p); assert.equal(await drawer(p), 0, "drawer tertutup setelah pilih menu");
    await p.locator('[data-act="watch-edit"]').click(); await p.waitForSelector("#shc"); await p.locator('[data-act="stopWatch"]').click(); await p.waitForSelector('[data-dlg="yes"]'); assert.deepEqual([await sheet(p), await dlg(p)], [1, 1]);
    await back(p); assert.deepEqual([await sheet(p), await dlg(p), inApp(p)], [1, 0, true]); ok("dialog di atas panel: Kembali menutup dialog saja, panel tetap");
    await back(p); assert.deepEqual([await sheet(p), inApp(p)], [0, true]); assert.equal(await p.locator('[data-watch="A1"]').count(), 1); ok("Kembali berikutnya menutup panel; halaman Pantauan tetap tampil");
    await back(p); assert.ok(!inApp(p)); ok("Kembali ketiga keluar dari aplikasi: tidak ada entri sisa dari pindah menu");
    assert.deepEqual(errs, []); await ctx.close(); }
  /* 3. ditutup lewat tombol / Escape / latar: tidak meninggalkan entri riwayat */
  { const { ctx, p } = await open(); await menu(p); await p.locator('[data-act="menu-close"]').click(); await p.waitForTimeout(500); assert.equal(await drawer(p), 0); await back(p); assert.ok(!inApp(p)); ok("drawer ditutup lewat tombol X: Kembali langsung keluar (tanpa entri sisa)"); await ctx.close(); }
  { const { ctx, p } = await open(); await menu(p); await p.keyboard.press("Escape"); await p.waitForTimeout(500); assert.equal(await drawer(p), 0); await back(p); assert.ok(!inApp(p)); ok("drawer ditutup lewat Escape: tanpa entri sisa"); await ctx.close(); }
  { const { ctx, p } = await open(); await menu(p); await p.mouse.click(385, 400); await p.waitForTimeout(500); assert.equal(await drawer(p), 0); await back(p); assert.ok(!inApp(p)); ok("drawer ditutup dengan mengetuk latar: tanpa entri sisa"); await ctx.close(); }
  /* 4. tutup lalu langsung buka (drawer ditutup oleh pilih menu, panel langsung dibuka) */
  { const { ctx, p } = await open(); await toPantauan(p); await p.locator('[data-act="watch-new"]').click(); await p.waitForSelector("#shc"); await back(p); assert.deepEqual([await sheet(p), inApp(p)], [0, true]); await back(p); assert.ok(!inApp(p)); ok("pindah menu lalu langsung buka panel: Kembali menutup panel, lalu keluar"); await ctx.close(); }
  /* 5. buka-tutup berulang */
  { const { ctx, p } = await open(); for (let i = 0; i < 4; i++) { await menu(p); await p.locator('[data-act="menu-close"]').click(); await p.waitForTimeout(350); } await menu(p); await back(p); assert.deepEqual([await drawer(p), inApp(p)], [0, true]); await back(p); assert.ok(!inApp(p)); ok("buka-tutup drawer 4x lalu buka: riwayat tetap konsisten (1 Kembali menutup, berikutnya keluar)"); await ctx.close(); }
  /* 6. desktop: sidebar lebar bukan lapisan */
  { const { ctx, p } = await open(1280, 800); await p.locator('[data-act="nav-toggle"]').click(); await p.waitForTimeout(300); await back(p); assert.ok(!inApp(p)); ok("desktop (sidebar lebar): mengubah sidebar tidak menambah entri; Kembali keluar"); await ctx.close(); }
  /* 7. tablet: sidebar overlay adalah lapisan */
  { const { ctx, p } = await open(820, 1100); await p.locator('[data-act="nav-toggle"]').click(); await p.waitForTimeout(350); const w1 = (await p.locator("#nav").boundingBox()).width; assert.ok(w1 > 200); await back(p); const w2 = (await p.locator("#nav").boundingBox()).width; assert.ok(w2 < 120 && inApp(p)); ok("tablet: sidebar yang melebar dapat ditutup dengan Kembali"); await ctx.close(); }
  await b.close(); console.log("Tes tombol Kembali LULUS");
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

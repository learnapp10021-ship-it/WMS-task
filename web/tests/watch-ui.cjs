/* Tes UI menu Pantauan: Admin tambah/ubah/perpanjang/hentikan + pengaturan; Supervisor hanya melihat; PIC & Admin menerima peringatan. Butuh build:offline + Playwright. */
const { chromium } = require("playwright"); const fs = require("fs"), assert = require("node:assert/strict"), path = require("path");
const HTML = fs.readFileSync(path.resolve(__dirname, "../dist-offline/index.html"), "utf8");
const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, plus = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return ymd(d); };
const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" }), now = new Date().toISOString();
const racks = Object.fromEntries([["A1-01-A", "A1"], ["A1-02-A", "A1"], ["A1-03-A", "A1"], ["A1-04-A", "A1"], ["A2-01-A", "A2"]].map(([c, a]) => [c, { area: a, status: "", items: [{ s: "1", n: "x", q: 5 }] }]));
const ent = (rack) => ({ id: "e-" + rack, t: now, a: "ok", rack, area: rack.slice(0, 2), pic: "p_a", name: "Andi", type: "stock", rows: [] });
const mkSeed = (watch = [], log = []) => ({ conf: { areas: [{ code: "A1", master: 0, pic: "p_a", active: true, moves: [] }, { code: "A2", master: 0, pic: "p_a", active: true, moves: [] }], people: [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin"), person("p_s", "Spv", "supervisor")], watch }, racks, names: {}, rackUpd: { A1: 1, A2: 1 }, log });
(async () => {
  const b = await chromium.launch(), ok = (m) => console.log("  ✓ " + m);
  const open = async (seed, who, w = 390, h = 844) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, seed);
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto("https://app.test/"); await p.selectOption("#lg-user", { label: who }); await p.click("#lg-go"); await p.waitForSelector("#nav"); return { ctx, p, errs }; };
  const go = async (p, t) => { const nb = p.locator(`#nav [data-tab="${t}"]:visible`); if (await nb.count()) await nb.click(); else { await p.click('header [data-act="menu"]'); await p.waitForTimeout(250); await p.locator(`#drawer [data-tab="${t}"]`).click(); } await p.waitForTimeout(350); };
  const conf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("so_rak_v3")).conf);
  /* ===== Admin ===== */
  { const { ctx, p, errs } = await open(mkSeed(), "Boss"); await go(p, "eye");
    assert.match(await p.locator("main").innerText(), /Belum ada area dalam pantauan/); ok("Admin: menu Pantauan ada; kosong → ajakan menambah");
    await p.locator('[data-act="watch-new"]').click(); await p.waitForSelector("#shc #wa"); assert.equal(await p.inputValue("#wa"), "A1"); assert.equal(await p.inputValue("#ws"), plus(0)); assert.equal(await p.inputValue("#wd"), plus(7)); ok("tambah: area pertama, mulai hari ini, deadline bawaan = hari ini + 7 (seminggu)");
    await p.fill("#wn", "Selisih besar bulan lalu"); await p.locator('[data-act="saveWatch"]').click(); await p.waitForSelector('[data-watch="A1"]');
    let c = await conf(p); assert.deepEqual([c.watch.length, c.watch[0].area, c.watch[0].due, c.watch[0].note, c.watch[0].active], [1, "A1", plus(7), "Selisih besar bulan bulan".replace("bulan bulan", "bulan lalu"), true]); ok("tersimpan: area A1, deadline +7 hari, catatan; kartu muncul");
    const card = await p.locator('[data-watch="A1"]').innerText(); assert.match(card, /0 dari 4 rak selesai SO/); assert.match(card, /PIC Andi/); assert.match(card, /Belum ada rak selesai/); assert.match(card, /sisa \d+ hari/); ok("kartu: PIC, 0 dari 4 rak, status, sisa waktu");
    /* riwayat tercatat */ assert.ok((await p.evaluate(() => JSON.parse(localStorage.getItem("so_rak_v3")).hist)).some((h) => h.sec === "Pantauan" && /Mulai pantau area A1/.test(h.text))); ok("perubahan tercatat di riwayat (bagian Pantauan)");
    /* pengaturan */ await p.fill("#wcd", "10"); await p.fill("#wcw", "2"); await p.locator('[data-act="watch-cfg"]').click(); await p.waitForTimeout(400); c = await conf(p); assert.deepEqual([c.watchDays, c.watchWarn], [10, 2]); ok("pengaturan: durasi bawaan 10 hari, ingatkan 2 hari sebelum deadline");
    await p.fill("#wcd", "0"); await p.locator('[data-act="watch-cfg"]').click(); await p.waitForTimeout(300); assert.equal((await conf(p)).watchDays, 10); ok("durasi 0 ditolak (nilai lama tetap)");
    /* tambah A2: area A1 sudah dipantau → tidak ditawarkan; deadline bawaan sekarang +10; chip 14 hari */
    await p.locator('[data-act="watch-new"]').click(); await p.waitForSelector("#wa"); assert.deepEqual(await p.locator("#wa option").allInnerTexts(), ["Area A2"]); assert.equal(await p.inputValue("#wd"), plus(10)); ok("area yang sudah dipantau tidak ditawarkan lagi; deadline bawaan mengikuti pengaturan (+10)");
    await p.getByRole("button", { name: "14 hari", exact: true }).click(); assert.equal(await p.inputValue("#wd"), plus(14)); await p.locator('[data-act="saveWatch"]').click(); await p.waitForSelector('[data-watch="A2"]'); assert.equal((await conf(p)).watch.find((w) => w.area === "A2").due, plus(14)); ok("chip '14 hari' mengisi deadline = mulai + 14");
    /* deadline sebelum mulai ditolak */ await p.locator('[data-watch="A1"] [data-act="watch-edit"]').click(); await p.waitForSelector("#wd"); await p.fill("#wd", plus(-3)); await p.locator('[data-act="saveWatch"]').click(); await p.waitForTimeout(300); assert.equal((await conf(p)).watch.find((w) => w.area === "A1").due, plus(7)); ok("deadline sebelum tanggal mulai ditolak");
    /* perpanjang */ await p.getByRole("button", { name: "Perpanjang +7 hari" }).click(); assert.equal(await p.inputValue("#wd"), plus(14)); await p.locator('[data-act="saveWatch"]').click(); await p.waitForTimeout(400); c = await conf(p); assert.equal(c.watch.find((w) => w.area === "A1").due, plus(14)); ok("'Perpanjang +7 hari' menambah 7 hari dari deadline (07 → 14)");
    assert.ok((await p.evaluate(() => JSON.parse(localStorage.getItem("so_rak_v3")).hist)).some((h) => /deadline .* → /.test(h.text))); ok("riwayat mencatat perubahan deadline lama → baru");
    /* hentikan */ await p.locator('[data-watch="A2"] [data-act="watch-edit"]').click(); await p.waitForSelector('[data-act="stopWatch"]'); await p.locator('[data-act="stopWatch"]').click(); await p.locator('[data-dlg="yes"]').click(); await p.waitForTimeout(500);
    assert.equal(await p.locator('[data-watch="A2"]').count(), 0); assert.match(await p.locator("main").innerText(), /Pantauan yang dihentikan[\s\S]*Area A2/); c = await conf(p); assert.equal(c.watch.find((w) => w.area === "A2").active, false); ok("hentikan: kartu pindah ke 'Pantauan yang dihentikan'");
    assert.deepEqual(errs, []); await ctx.close(); }
  /* ===== Supervisor: hanya melihat ===== */
  { const seed = mkSeed([{ id: "w1", area: "A1", start: plus(-2), due: plus(5), note: "", active: true, closed: "", by: "Boss" }], [ent("A1-01-A"), ent("A1-02-A")]); const { ctx, p } = await open(seed, "Spv"); await go(p, "eye");
    const t = await p.locator("main").innerText(); assert.match(t, /2 dari 4 rak selesai SO/); assert.match(t, /50%/); assert.equal(await p.locator('[data-act="watch-new"], [data-act="watch-new2"], [data-act="watch-edit"], [data-act="watch-cfg"]').count(), 0); ok("Supervisor: melihat kemajuan 2/4 (50%) tanpa tombol tambah/ubah/pengaturan");
    assert.match(await p.locator('[data-watch="A1"]').innerText(), /Kesesuaian Item[\s\S]*Stock per Bin/); ok("kartu memuat Kesesuaian Item dan Stock per Bin dari rak yang sudah selesai"); await ctx.close(); }
  /* ===== Peringatan ===== */
  { const seed = mkSeed([{ id: "w1", area: "A1", start: plus(-9), due: plus(-1), note: "", active: true, closed: "", by: "Boss" }]);
    { const { ctx, p } = await open(seed, "Andi"); await p.waitForTimeout(600); assert.match(await p.locator("main").innerText(), /Pantauan area A1 MELEWATI deadline/); ok("PIC area itu melihat peringatan 'Pantauan area A1 MELEWATI deadline' di Beranda"); await ctx.close(); }
    { const { ctx, p } = await open(seed, "Boss"); await go(p, "mon"); await p.waitForTimeout(400); assert.match(await p.locator("main").innerText(), /Andi: Pantauan area A1 MELEWATI deadline/); ok("Admin melihat peringatan yang sama (dengan nama PIC) di Monitor"); await ctx.close(); } }
  await b.close(); console.log("Tes pantauan (UI) LULUS");
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

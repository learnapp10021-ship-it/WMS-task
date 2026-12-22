/* Admin melakukan adjustment hasil seluruh tim: default "Belum di-adjust", papan per PIC, tandai sudah di-upload, buka lagi,
   dan peringatan SO ulang. Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const baca = require("./baca-xlsx.cjs");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const kode = (i) => `A1-${String(i).padStart(2, "0")}-A`, SKU = (i) => String(1000 + i);
const P = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const SEED = {
  conf: { people: [P("admin", "Admin", "admin"), P("spv", "Supervisor", "supervisor"), P("p1", "Wirja", "pic")], areas: [{ code: "A1", master: 12, pic: "p1", active: true, moves: [] }], racks: {},
    sched: [{ id: "w", name: "SO Mingguan", freq: "mingguan", weekStart: 1, weekday: 6, time: "17:00", monthDay: 28, startDate: "", dueDate: "", target: { mode: "persen", val: 100 }, who: [], warn: 24, active: true, since: 0 }], primary: "w" },
  racks: Object.fromEntries([...Array(12)].map((_, i) => [kode(i + 1), { area: "A1", status: "", items: [{ s: SKU(i + 1), n: "Barang " + (i + 1), q: 100 }] }])), rackUpd: { A1: 1 }, names: {}, log: [], hist: [], who: "", dev: "devA", installed: Date.parse("2026-11-01T00:00:00+07:00"),
};
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch(); let n = 0; const ok = (m) => { n++; console.log("  ✓ " + m); };
  for (const [tag, w, h] of [["hp", 360, 740], ["desktop", 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, timezoneId: "Asia/Jakarta", locale: "id-ID" }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.setFixedTime(new Date("2026-12-01T10:00:00+07:00"));
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, SEED);
    const wait = (ms = 120) => p.waitForTimeout(ms);
    const login = async (name) => { await p.selectOption("#lg-user", { label: name }); await p.click("#lg-go"); await p.waitForSelector("#nav"); await wait(); };
    const ganti = async () => { await p.click(tag === "hp" ? 'header [data-act="menu"]' : "header button:has-text('Ganti')"); if (tag === "hp") await p.click('#drawer [data-act="switch-user"]'); await wait(250); };
    const tab = async (t) => { await p.evaluate((t) => document.querySelector(`#nav [data-tab="${t}"]`).click(), t); await wait(250); };
    const ya = async () => { await p.click('[data-dlg="yes"]'); await wait(250); };
    const semuaRak = () => p.locator('[aria-label="Status SO"] button:has-text("Semua")').click();
    const buka = async (c) => { await tab("rak"); await semuaRak(); await p.fill("#q", c); await wait(350); await p.click(`#ls [data-rack="${c}"]`); await wait(250); };
    const unduh = async (k) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(`[data-dl="${k}"]`)]); await wait(); return { name: d.suggestedFilename(), rows: baca.rows(readFileSync(await d.path())).slice(1) }; };
    const angka = async () => Object.fromEntries(await p.locator("#papan [data-adj]").evaluateAll((l) => l.map((e) => [e.dataset.adj, +e.querySelector("b").innerText])));
    const lebar = async (m) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag} ${m}: tanpa scroll horizontal`);

    await p.goto("https://app.test/"); await login("Wirja");
    /* PIC mengerjakan 3 rak sesuai + 1 rak selisih, tanpa menekan Simpan SO hari ini */
    await p.locator("#so-card").getByRole("button", { name: /Mulai SO/ }).click();
    for (let i = 0; i < 3; i++) { await p.waitForSelector('#shc [data-act="allok"]'); await p.click('#shc [data-act="allok"]'); await wait(150); }
    await p.keyboard.press("Escape"); await wait(); await buka(kode(9)); await p.fill("#a0", "90"); await p.click('[data-act="saveRack"]'); await wait(250);

    /* Admin: default Belum di-adjust, papan per PIC */
    await ganti(); await login("Admin"); await tab("adj");
    assert.equal(await p.inputValue("#batch"), "belum"); assert.deepEqual(await angka(), { selesai: 4, belum: 4, sudah: 0 });
    assert.match(await p.locator("#papan").innerText(), /Wirja/); await lebar("hasil admin");
    await p.screenshot({ path: resolve(web, `.test-build/adjadmin-${tag}.png`), fullPage: true, style: "#toasts{display:none!important}" });
    let f = await unduh("st"); assert.deepEqual(f.rows.map((r) => r[3]), ["A1-09A"], "Tahap 2 hanya rak yang selisih"); assert.match(f.name, /^adjust_stock_semua_2026-12-01_\d{4}\.xlsx$/, "nama file ada jam");
    ok(`${tag}: Admin melihat hasil PIC tanpa harus Simpan SO hari ini`);

    /* kunci unduh: setelah diunduh tombol mati, bertahan setelah muat ulang, bisa dibuka lagi dengan konfirmasi */
    const st = p.locator('[data-dl="st"]'); assert.equal(await st.isDisabled(), true, "Tahap 2 terkunci setelah diunduh"); assert.match(await st.innerText(), /Sudah diunduh/);
    assert.equal(await p.locator('[data-copy="st"]').isDisabled(), true, "Salin ikut terkunci"); assert.match(await p.locator('[data-dl-info="st"]').innerText(), /oleh Admin/);
    assert.equal(await p.locator('[data-dl="n0"]').isDisabled(), true, "Tahap 1 kosong tetap mati"); assert.equal(await p.locator('[data-dl-info="n0"]').count(), 0, "Tahap 1 belum pernah diunduh");
    await p.reload(); await p.waitForSelector("#nav"); await tab("adj"); assert.equal(await p.locator('[data-dl="st"]').isDisabled(), true, "kunci bertahan setelah muat ulang");
    await p.click('[data-act="dl-buka"][data-k="st"]'); assert.match(await p.locator("#dlgc").innerText(), /sudah diunduh[\s\S]*Upload dua kali/); await p.click('[data-dlg="no"]'); await wait(); assert.equal(await st.isDisabled(), true, "batal = tetap terkunci");
    await p.click('[data-act="dl-buka"][data-k="st"]'); await ya(); assert.equal(await st.isEnabled(), true, "kunci dibuka"); f = await unduh("st"); assert.equal(f.rows.length, 1); assert.equal(await st.isDisabled(), true, "terkunci lagi setelah unduh ulang");
    ok(`${tag}: tombol unduh terkunci setelah diunduh, dibuka lagi dengan konfirmasi`);

    /* tandai sudah di-upload */
    await p.click('[data-act="adj-done"]'); assert.match(await p.locator("#dlgc").innerText(), /Tandai 4 rak sudah di-upload/); await ya();
    assert.deepEqual(await angka(), { selesai: 4, belum: 0, sudah: 4 }); assert.match(await p.locator("main").innerText(), /Semua hasil sudah di-adjust/);
    assert.equal(await p.locator('[data-act="adj-done"]').count(), 0); assert.match(await p.locator("#riwayat-adj").innerText(), /4 rak/); await lebar("setelah tandai");
    await p.selectOption("#batch", "all"); await wait(); assert.match(await p.locator("#sudah-adj").innerText(), /4 rak di pilihan ini sudah di-adjust/); assert.equal(await p.locator('[data-act="adj-done"]').count(), 0);
    ok(`${tag}: tandai sudah di-upload memindahkan rak dari Belum di-adjust`);

    /* buka lagi */
    await p.selectOption("#batch", "belum"); await wait(); await p.click('[data-act="adj-buka"]'); await ya();
    assert.deepEqual(await angka(), { selesai: 4, belum: 4, sudah: 0 }); assert.equal(await p.locator("#riwayat-adj").count(), 0);
    await p.click('[data-act="adj-done"]'); await ya(); assert.deepEqual(await angka(), { selesai: 4, belum: 0, sudah: 4 });
    ok(`${tag}: Buka lagi mengembalikan rak, lalu bisa ditandai ulang`);

    /* PIC mengerjakan rak baru dan men-SO ulang rak yang sudah di-adjust */
    await ganti(); await login("Wirja"); await buka(kode(9)); await p.fill("#a0", "80"); await p.click('[data-act="saveRack"]'); await wait(250);
    await p.click('[data-dlg="yes"]').catch(() => {}); await wait(250);
    await ganti(); await login("Admin"); await tab("adj");
    assert.deepEqual(await angka(), { selesai: 4, belum: 1, sudah: 3 });
    assert.equal(await p.locator('[data-dl="st"]').isEnabled(), true, "hasil baru = tombol aktif lagi"); f = await unduh("st"); assert.deepEqual(f.rows.map((r) => r[3]), ["A1-09A"], "hanya hasil yang belum pernah diunduh"); assert.match(await p.locator("#so-ulang").innerText(), /1 rak di-SO ulang setelah di-adjust[\s\S]*A1-09-A/);
    ok(`${tag}: SO ulang setelah di-adjust diberi peringatan`);

    /* Supervisor: hanya melihat, tanpa tombol tandai */
    await ganti(); await login("Supervisor"); await tab("adj");
    assert.match(await p.locator("#papan").innerText(), /Wirja/); assert.equal(await p.locator('[data-act="adj-done"]').count(), 0); assert.equal(await p.locator('[data-act="adj-buka"]').count(), 0);
    await tab("hist"); assert.match(await p.locator("main").innerText(), /Adjustment[\s\S]*rak di-upload ke WMS/);
    assert.deepEqual(errs, [], `${tag}: tanpa error konsol`); ok(`${tag}: Supervisor hanya melihat`); await ctx.close();
  }
  await browser.close(); console.log(`Tes adjustment Admin LULUS (${n} pemeriksaan)`);
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

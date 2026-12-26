/* Tutup bulan per area: tombol manual hanya aktif bila area 100%, hasil diarsipkan, area langsung lanjut ke bulan berikutnya
   walau bulan berjalan, dan angka bulan yang ditutup tidak berubah. Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const P = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const rk = (a, n) => Object.fromEntries([...Array(n)].map((_, i) => [`${a}-${String(i + 1).padStart(2, "0")}-A`, { area: a, status: "", items: [{ s: String(1000 + i), n: "Barang " + i, q: 10 }] }]));
const SEED = {
  conf: { people: [P("admin", "Admin", "admin"), P("spv", "Supervisor", "supervisor"), P("p1", "Wirja", "pic"), P("p2", "Dede", "pic")], areas: [{ code: "A1", master: 3, pic: "p1", active: true, moves: [] }, { code: "B1", master: 2, pic: "p2", active: true, moves: [] }], racks: {},
    sched: [{ id: "b", name: "SO Bulanan", freq: "bulanan", weekStart: 1, weekday: 6, time: "17:00", monthDay: 28, startDate: "", dueDate: "", target: { mode: "persen", val: 100 }, who: [], warn: 24, active: true, since: 0 }], primary: "b" },
  racks: { ...rk("A1", 3), ...rk("B1", 2) }, rackUpd: { A1: 1, B1: 1 }, names: {}, log: [], hist: [], who: "", dev: "devA", installed: Date.parse("2026-11-01T00:00:00+07:00"),
};
(async () => {
  const browser = await chromium.launch(); let n = 0; const ok = (m) => { n++; console.log("  ✓ " + m); };
  for (const [tag, w, h] of [["hp", 360, 740], ["desktop", 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: "Asia/Jakarta", locale: "id-ID" }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.setFixedTime(new Date("2026-12-10T10:00:00+07:00"));
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, SEED);
    const wait = (ms = 120) => p.waitForTimeout(ms);
    const login = async (name) => { await p.selectOption("#lg-user", { label: name }); await p.click("#lg-go"); await p.waitForSelector("#nav"); await wait(); };
    const ganti = async () => { await p.click(tag === "hp" ? 'header [data-act="menu"]' : "header button:has-text('Ganti')"); if (tag === "hp") await p.click('#drawer [data-act="switch-user"]'); await wait(250); };
    const tab = async (t) => { await p.evaluate((t) => document.querySelector(`#nav [data-tab="${t}"]`).click(), t); await wait(250); };
    const ya = async () => { await p.click('[data-dlg="yes"]'); await wait(250); };
    const info = (a) => p.locator(`#tutup-bulan [data-area="${a}"] [data-info]`).innerText();
    const lebar = async (m) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag} ${m}: tanpa scroll horizontal`);

    await p.goto("https://app.test/"); await login("Wirja");
    await p.locator("#so-card").getByRole("button", { name: /Mulai SO/ }).click();
    for (let i = 0; i < 3; i++) { await p.waitForSelector('#shc [data-act="allok"]'); await p.click('#shc [data-act="allok"]'); await wait(150); }
    await wait(300); if (await p.locator("#shc").count()) await p.keyboard.press("Escape"); await wait();

    /* Admin: A1 100% bisa ditutup, B1 (0 dari 2) tidak */
    await ganti(); await login("Admin"); await tab("mon");
    assert.equal(await p.locator('#tutup-bulan [data-act="tutup"][data-area="A1"]').isEnabled(), true, "A1 100% bisa ditutup");
    assert.equal(await p.locator('#tutup-bulan [data-act="tutup"][data-area="B1"]').isDisabled(), true, "B1 belum 100%: tombol mati");
    assert.match(await info("A1"), /3 dari 3 rak.*siap ditutup/); assert.match(await info("B1"), /0 dari 2 rak/); await lebar("kartu tutup bulan");
    ok(`${tag}: tombol Tutup & lanjut hanya aktif untuk area yang sudah 100%`);

    /* batal di dialog = tidak ada perubahan */
    await p.click('[data-act="tutup"][data-area="A1"]'); assert.match(await p.locator("#dlgc").innerText(), /Tutup bulan Desember 2026 untuk area A1[\s\S]*lanjut ke Januari 2027/); await p.click('[data-dlg="no"]'); await wait();
    assert.equal(await p.locator('[data-st="closed"]').count(), 0);
    await p.clock.setFixedTime(new Date("2026-12-10T10:05:00+07:00")); await p.click('[data-act="tutup"][data-area="A1"]'); await ya();
    await p.clock.setFixedTime(new Date("2026-12-10T10:30:00+07:00"));
    assert.match(await info("A1"), /Ditutup.*3\/3 rak.*Januari 2027: 0\/3 rak/); assert.equal(await p.locator('[data-act="tutup"][data-area="A1"]').count(), 0);
    await p.click("#arsip-tutup summary"); assert.match(await p.locator('[data-arsip="A1"]').innerText(), /Desember 2026[\s\S]*3\/3 rak/);
    ok(`${tag}: Admin menutup area A1, hasil diarsipkan`);

    /* bulan Desember tetap 100% di Monitor; PIC mulai dari nol untuk bulan berikutnya */
    assert.match(await p.locator("main").innerText(), /Progress seluruh PIC[\s\S]*60%/, "Desember: 3 dari 5 rak (A1 selesai, B1 belum)");
    await ganti(); await login("Wirja");
    await p.locator("#so-card").getByRole("button", { name: /Mulai SO/ }).click(); await p.waitForSelector('#shc [data-act="allok"]', { timeout: 3000 });
    await p.click('#shc [data-act="allok"]'); await wait(300); await p.keyboard.press("Escape"); await wait();
    await ganti(); await login("Admin"); await tab("mon");
    assert.match(await info("A1"), /Januari 2027: 1\/3 rak/); assert.match(await p.locator("main").innerText(), /Progress seluruh PIC[\s\S]*60%/, "Desember tidak berubah oleh SO bulan depan");
    await p.click('[data-act="tutup-buka"][data-area="A1"]'); await wait(); assert.equal(await p.locator('[data-dlg="yes"]').count(), 0, "tidak bisa dibatalkan setelah dikerjakan");
    assert.match(await p.locator("#toasts").innerText(), /Tidak bisa dibatalkan/);
    ok(`${tag}: SO sesudah tutup dihitung bulan berikutnya, bulan ini tidak berubah`);

    /* hasil lama dan baru sama-sama tampil di Hasil (belum di-adjust) */
    await tab("adj"); assert.match(await p.locator("main").innerText(), /4/, "hasil Hasil memuat rak lama dan baru");

    /* ganti bulan: Januari memuat hasil yang sudah dikerjakan lebih awal */
    await p.clock.setFixedTime(new Date("2027-01-05T10:00:00+07:00")); await p.reload(); await p.waitForSelector("#nav"); await tab("mon");
    assert.match(await info("A1"), /0 dari 3 rak|1 dari 3 rak/); assert.equal(await p.locator('[data-st="closed"]').count(), 0, "Januari: belum ada yang ditutup");
    assert.match(await info("A1"), /1 dari 3 rak/, "1 rak dikerjakan lebih awal ikut Januari");
    await p.click("#arsip-tutup summary"); assert.match(await p.locator('[data-arsip="A1"]').innerText(), /Desember 2026/);
    ok(`${tag}: ganti bulan, hasil yang dikerjakan lebih awal masuk bulan baru, arsip tetap`);
    assert.deepEqual(errs, [], "tanpa error JS"); await ctx.close();
  }
  await browser.close(); console.log(`${n} pemeriksaan lulus`);
})().catch((e) => { console.error(e); process.exit(1); });

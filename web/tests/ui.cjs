/* Tes interaksi antarmuka di HP dan desktop (mode demo): panel (fokus, kunci gulir, tombol utama selalu terlihat),
   isian jumlah, simpan dan batalkan SO, dialog, unggah file, tombol di semua halaman Pengaturan. Butuh build:offline + Playwright. */
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const HTML = readFileSync(resolve(__dirname, "../dist-offline/index.html"), "utf8");
const CSV = "Rak,Area,Kode Item,Nama Item,Onhand\nA1-09-A,A1,111,Pipa Uji,5\nA2-09-A,A2,222,Elbow Uji,7\n";

/* Data PIC: "tempel dari Excel" dan "Cadangan & pemeliharaan" dilipat; buka seperti pengguna */
const lipatan = async (p) => { for (const s of ["#paste-box", "#backup-box"]) if ((await p.locator(s).count()) && !(await p.locator(s).evaluate((d) => d.open))) await p.click(`${s} > summary`); };
(async () => {
  const browser = await chromium.launch(); let n = 0;
  for (const [sz, w, h] of [["hp", 390, 760], ["desktop", 1366, 700]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, locale: "id-ID", timezoneId: "Asia/Jakarta", serviceWorkers: "block" });
    const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
    await p.route("**/*", (r) => (r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort()));
    await p.goto("https://app.test/"); await p.click('[data-act="demo"]');
    const wait = (ms = 150) => p.waitForTimeout(ms), tag = (s) => `${sz}: ${s}`;
    const login = async (who) => { await p.selectOption("#lg-user", { label: who }); await p.click("#lg-go"); await wait(250); };
    const logout = async () => { if (w >= 640) await p.click("header >> text=Ganti"); else { await p.click('header [data-act="menu"]'); await wait(250); await p.click('#drawer [data-act="switch-user"]'); } await wait(250); };
    const go = async (tab) => { const b = p.locator(`#nav [data-tab="${tab}"]:visible`); if (await b.count()) await b.first().click(); else { await p.click('header [data-act="menu"]'); await wait(250); await p.click(`#drawer [data-tab="${tab}"]`); } await wait(250); };
    const sheetOpen = () => p.locator("#shc").count(), dialog = () => p.locator(".dlg");
    const locked = () => p.evaluate(() => document.documentElement.classList.contains("lock"));
    const focusIn = (sel) => p.evaluate((s) => !!document.activeElement?.closest(s), sel);
    /* tombol utama panel harus terlihat penuh tanpa menggulir */
    const footerVisible = async (name) => {
      const box = await p.locator("#shc .sf button").last().boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= h + 1, tag(`tombol utama panel ${name} terlihat (${box && Math.round(box.y + box.height)}/${h})`));
    };
    const escape = async (name) => { await p.keyboard.press("Escape"); await wait(250); assert.equal(await sheetOpen(), 0, tag(`Esc menutup panel ${name}`)); assert.equal(await locked(), false, tag("gulir halaman dibuka lagi")); };

    /* ---- PIC ---- */
    await login("Andi");
    await p.click('main [data-area="A2"]'); await wait();
    assert.equal(await p.locator('[aria-label="Filter area"]').getByRole("button", { name: "A2", exact: true }).getAttribute("aria-pressed"), "true", tag("ketuk area di Beranda membuka daftar rak area itu"));
    await p.locator('[aria-label="Filter area"]').getByRole("button", { name: "Semua" }).click(); await wait();
    const rows = () => p.locator("#ls button.rk").count(), before = await rows(); assert.ok(before > 1);
    const code = await p.locator("#ls button.rk").first().getAttribute("data-rack");
    await p.locator("#ls button.rk").first().click(); await wait(300);
    assert.equal(await sheetOpen(), 1); assert.equal(await locked(), true, tag("gulir halaman dikunci saat panel terbuka"));
    assert.ok(await focusIn("#shc"), tag("fokus pindah ke panel"));
    for (let i = 0; i < 40; i++) await p.keyboard.press("Tab");
    assert.ok(await focusIn("#shc"), tag("Tab tidak keluar dari panel"));
    await footerVisible("rak");
    const sys = +(await p.getAttribute("#a0", "placeholder"));
    await p.getByRole("button", { name: "Tambah", exact: true }).first().click(); await wait();
    assert.equal(await p.inputValue("#a0"), String(sys + 1), tag("tombol Tambah"));
    assert.match(await p.locator("#shc").innerText(), /Selisih \+1/, tag("selisih langsung terlihat"));
    await p.getByRole("button", { name: "Kurangi", exact: true }).first().click(); await wait(); assert.equal(await p.inputValue("#a0"), String(sys), tag("tombol Kurangi"));
    await p.getByRole("button", { name: "Samakan dengan sistem" }).first().click(); await wait(); assert.match(await p.locator("#shc").innerText(), /Sesuai/);
    await p.focus("#a0"); await p.keyboard.press("Enter"); await wait();
    assert.equal(await p.evaluate(() => document.activeElement.id), "a1", tag("Enter pindah ke barang berikutnya"));
    await escape("rak");
    assert.equal(await p.evaluate(() => document.activeElement?.getAttribute("data-rack")), code, tag("fokus kembali ke baris rak"));
    /* simpan lalu batalkan */
    await p.locator(`#ls [data-rack="${code}"]`).click(); await wait(300);
    const qty = p.locator('#shc input[type="number"]'); for (let i = 0; i < (await qty.count()); i++) await qty.nth(i).fill(await qty.nth(i).getAttribute("placeholder"));
    await p.click('[data-act="saveRack"]'); await wait(300);
    assert.equal(await sheetOpen(), 0); assert.equal(await rows(), before - 1, tag("rak tersimpan hilang dari Belum SO"));
    await p.locator('[aria-label="Status SO"]').getByRole("button", { name: "Semua" }).click(); await wait();
    await p.locator(`#ls [data-rack="${code}"]`).click(); await wait(300); await footerVisible("rak selesai");
    await p.click('[data-act="undo"]'); await wait(); assert.ok(await focusIn(".dlg"), tag("fokus pindah ke dialog"));
    await dialog().getByRole("button", { name: "Batalkan SO", exact: true }).click(); await wait(300);
    await p.locator('[aria-label="Status SO"]').getByRole("button", { name: "Belum SO" }).click(); await wait();
    assert.equal(await rows(), before, tag("pembatalan mengembalikan rak ke Belum SO"));
    /* unggah file: pilih file dan seret */
    await go("data");
    await p.setInputFiles("#f", { name: "rak.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) }); await wait(300);
    assert.match(await p.locator("#msg").innerText(), /2 rak \(2 baris\) berhasil diimport/, tag("import lewat pilih file"));
    await p.evaluate((csv) => { const dt = new DataTransfer(); dt.items.add(new File([csv.replace("A1-09-A", "A1-08-A")], "rak.csv", { type: "text/csv" })); document.querySelector('label[for="f"]').dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })); }, CSV); await wait(300);
    await go("rak"); assert.equal(await p.locator('#ls [data-rack="A1-08-A"]').count(), 1, tag("import lewat seret file langsung tampil di daftar rak"));
    /* hapus data: batal dulu, lalu hapus; keadaan kosong punya jalan ke tab Data */
    await go("data"); await lipatan(p); await p.click('[data-act="wipe"]'); await wait();
    assert.equal(await dialog().count(), 1, tag("dialog hapus muncul")); await dialog().getByRole("button", { name: "Batal", exact: true }).click(); await wait();
    assert.equal(await dialog().count(), 0);
    await p.click('[data-act="wipe"]'); await wait(); await dialog().getByRole("button", { name: "Hapus", exact: true }).click(); await wait(300);
    await go("home"); await p.getByRole("button", { name: "Ke Data" }).click(); await wait();
    assert.equal(await p.locator("#pt").count(), 1, tag("tombol Ke Data membuka tab Data"));
    await p.click('[data-act="reset-demo"]'); await wait(); await dialog().getByRole("button", { name: "Reset", exact: true }).click(); await wait(300);

    /* ---- Admin ---- */
    if (await p.locator("#lg-user").count() === 0) await logout();
    await login("Admin Demo");
    await go("sel"); assert.ok(await p.locator('select[aria-label="Filter PIC"]').isVisible(), tag("filter PIC terlihat di Selisih"));
    await p.selectOption('select[aria-label="Filter PIC"]', { label: "Budi" }); await wait(); assert.match(await p.locator("main").innerText(), /Belum ada rak dengan selisih/);
    await go("adj"); assert.equal(await p.locator('select[aria-label="Filter PIC"] option:checked').innerText(), "Budi", tag("filter PIC berlaku sama di Hasil"));
    await p.selectOption('select[aria-label="Filter PIC"]', "");
    await go("set");
    const menu = async (name) => { await p.locator('[aria-label="Menu pengaturan"]').getByRole("button", { name, exact: true }).click(); await wait(); };
    const opens = async (click, field, name) => { await click(); await wait(300); assert.equal(await p.locator(field).count(), 1, tag(`${name} membuka panel`)); await footerVisible(name); await escape(name); };
    await menu("Pengguna"); await opens(() => p.locator("main [data-edit]").first().click(), "#fn", "ubah pengguna"); await opens(() => p.getByRole("button", { name: "+ Tambah pengguna" }).click(), "#fn", "tambah pengguna");
    await menu("PIC"); await opens(() => p.getByRole("button", { name: "Ubah PIC & area" }).first().click(), "#fa", "ubah PIC"); await opens(() => p.getByRole("button", { name: "+ Tambah PIC" }).click(), "#fa", "tambah PIC");
    await menu("Assignment"); const own = p.locator("#own_A1"), old = await own.inputValue();
    await own.selectOption({ label: "Citra" }); await wait(); await dialog().getByRole("button", { name: "Batal", exact: true }).click(); await wait(); assert.equal(await own.inputValue(), old, tag("batal pindah area mengembalikan pilihan"));
    await own.selectOption({ label: "Citra" }); await wait(); await dialog().locator(".sf button").last().click(); await wait(300); assert.equal(await own.inputValue(), "demo-citra", tag("pindah area tersimpan"));
    assert.match(await p.locator("main").innerText(), /Area A1, C1/, tag("beban per PIC ikut berubah"));
    await menu("Area & Rak"); await opens(() => p.locator('[data-area-edit="A1"]').click(), "#shc .sf", "ubah area"); await opens(() => p.getByRole("button", { name: "+ Tambah area" }).click(), "#shc .sf", "tambah area"); await opens(() => p.getByRole("button", { name: "+ Tambah rak" }).click(), "#shc .sf", "tambah rak");
    await p.fill("#rq", "A1-03"); await wait(); await opens(() => p.locator("#rl button.rk").first().click(), "#shc .sf", "ubah rak");
    await menu("Deadline"); await opens(() => p.locator("main [data-due]").first().click(), "#dn", "ubah deadline"); await opens(() => p.getByRole("button", { name: "+ Tambah deadline" }).click(), "#dn", "tambah deadline");
    /* simpan dari panel: daftar ikut diperbarui */
    await p.getByRole("button", { name: "+ Tambah deadline" }).click(); await wait(300); await p.fill("#dn", "Target uji"); await p.click('[data-act="saveDue"]'); await wait(300);
    assert.equal(await sheetOpen(), 0); assert.equal(await p.locator("main [data-due]", { hasText: "Target uji" }).count(), 1, tag("deadline baru tampil"));
    await menu("Akses"); await menu("File"); await menu("Riwayat"); assert.match(await p.locator("main").innerText(), /Target uji/, tag("riwayat perubahan mencatat"));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, tag("tanpa scroll horizontal"));
    assert.deepEqual(errs, [], tag("tanpa error")); n++; await ctx.close();
  }
  await browser.close(); console.log(`Tes interaksi LULUS (${n} ukuran layar)`);
})().catch((e) => { console.error(e.message); process.exit(1); });

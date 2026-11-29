/* Tes layar login (pilih pengguna + PIN). Butuh: npm run build:offline, Playwright + Chromium. Mode lokal dengan data awal berisi PIN. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const h = (s) => createHash("sha256").update("so-rak:" + s).digest("hex");
const person = (id, name, role, pin = "") => ({ id, name, role, active: true, pin, uid: "" });
const SEED = { conf: { areas: [], people: [person("p_andi", "Andi", "pic", h("1234")), person("p_budi", "Budi", "pic"), person("p_sari", "Sari", "supervisor", h("5678")), { ...person("p_off", "Nonaktif", "pic"), active: false }] }, log: [], racks: {}, names: {} };
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch(); let n = 0;
  for (const [sz, w, hh] of [["hp", 390, 844], ["tablet", 820, 1100], ["desktop", 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hh }, hasTouch: w < 800, colorScheme: "dark" });
    const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|fetching the script/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript((seed) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(seed)); }, SEED);
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto("https://app.test/"); const t = (m) => `${sz}: ${m}`;
    const switchUser = async () => { if (w < 640) { await p.click('header [data-act="menu"]'); await p.waitForTimeout(250); await p.click('#drawer [data-act="switch-user"]'); } else await p.click("header >> text=Ganti"); await p.waitForTimeout(100); };
    /* awal */
    assert.equal(await p.locator("#lg-go").isDisabled(), true, t("tombol Masuk nonaktif sebelum pilih"));
    assert.equal(await p.locator("#lg-pin").isDisabled(), true, t("PIN nonaktif sebelum pilih"));
    const opts = await p.locator("#lg-user option").allTextContents(); assert.deepEqual(opts, ["Pilih pengguna…", "Andi", "Budi", "Sari"], t("daftar pengguna aktif, dikelompokkan"));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, t("tanpa scroll horizontal"));
    await p.screenshot({ path: resolve(web, `.test-build/login-${sz}-1.png`) });
    /* pengguna tanpa PIN */
    await p.selectOption("#lg-user", { label: "Budi" }); assert.equal(await p.locator("#lg-pin").isDisabled(), true, t("Budi: PIN nonaktif")); assert.match(await p.locator("#lg-pin").getAttribute("placeholder"), /Tidak perlu PIN/, t("Budi: info tanpa PIN"));
    assert.equal(await p.locator("#lg-go").isDisabled(), false, t("Budi: tombol aktif")); await p.click("#lg-go"); await p.waitForTimeout(150);
    assert.match(await p.locator("header").innerText(), /Beranda/, t("Budi masuk")); assert.equal(await p.locator("#lg-go").count(), 0, t("layar login hilang"));
    await switchUser(); await p.waitForTimeout(100);
    /* pengguna dengan PIN */
    await p.selectOption("#lg-user", { label: "Andi" }); assert.equal(await p.locator("#lg-pin").isDisabled(), false, t("Andi: PIN aktif"));
    assert.equal(await p.evaluate(() => document.activeElement?.id), "lg-pin", t("fokus pindah ke PIN")); assert.equal(await p.locator("#lg-go").isDisabled(), true, t("Andi: tombol nonaktif tanpa PIN"));
    await p.fill("#lg-pin", "9999"); await p.screenshot({ path: resolve(web, `.test-build/login-${sz}-2.png`) }); await p.click("#lg-go"); await p.waitForTimeout(200);
    assert.match(await p.locator("#lg-err").innerText(), /PIN salah/, t("PIN salah: pesan")); assert.equal(await p.inputValue("#lg-pin"), "", t("PIN dikosongkan")); assert.equal(await p.locator("#lg-go").count(), 1, t("tetap di layar login"));
    await p.screenshot({ path: resolve(web, `.test-build/login-${sz}-3.png`) });
    await p.fill("#lg-pin", "1234"); assert.equal(await p.locator("#lg-err").count(), 0, t("pesan hilang saat mengetik"));
    assert.equal(await p.getAttribute("#lg-pin", "type"), "password", t("PIN tersembunyi")); await p.click('button[aria-label="Tampilkan PIN"]'); assert.equal(await p.getAttribute("#lg-pin", "type"), "text", t("PIN terlihat")); await p.click('button[aria-label="Sembunyikan PIN"]');
    await p.press("#lg-pin", "Enter"); await p.waitForTimeout(200); assert.match(await p.locator("header").innerText(), /Beranda/, t("Andi masuk dengan Enter"));
    /* ganti pengguna lain: PIN tidak terbawa */
    await switchUser(); await p.selectOption("#lg-user", { label: "Sari" }); assert.equal(await p.inputValue("#lg-pin"), "", t("PIN tidak terbawa"));
    await p.fill("#lg-pin", "1234"); await p.click("#lg-go"); await p.waitForTimeout(200); assert.match(await p.locator("#lg-err").innerText(), /PIN salah/, t("PIN pengguna lain ditolak"));
    assert.deepEqual(errs, [], t("tanpa error konsol")); n++; await ctx.close();
  }
  await browser.close(); console.log(`Tes login LULUS (${n} ukuran layar)`);
})().catch((e) => { console.error(e.message); process.exit(1); });

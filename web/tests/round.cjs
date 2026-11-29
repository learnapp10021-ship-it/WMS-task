/* Alur harian di browser: SO sebagian rak → import ulang besoknya → hanya rak terbuka; Admin memulai putaran baru.
   Butuh: npm run build:offline, Playwright + Chromium. Tangkapan layar masuk .test-build/. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const CODES = ["A1-16-A", "A1-17-A", "A1-18-A", "A1-19-A"];
const CSV = "Rak;Area;Kode Item;Nama Item;Onhand\n" + CODES.map((r, i) => `${r};A1;10${i};Barang ${i};${i + 2}`).join("\n");
const seed = (freq) => ({ conf: { areas: [{ code: "A1", master: 0, pic: "p_a", active: true, moves: [] }], people: [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")], sched: [{ id: "s", name: "SO", freq, weekStart: 1, weekday: 6, time: "17:00", monthDay: 28, startDate: "", dueDate: "", target: { mode: "persen", val: 100 }, who: [], warn: 24, active: true, since: 0 }], primary: "s" }, racks: {}, names: {}, log: [], rackUpd: {} });
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch();
  for (const freq of ["mingguan", "harian"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Jakarta", locale: "id-ID" }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.install({ time: new Date("2026-11-29T09:00:00+07:00") }); /* Minggu: besoknya siklus mingguan berganti */
    await p.route("**/*", (r) => (r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort()));
    await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, seed(freq));
    await p.goto("https://app.test/");
    const wait = () => p.waitForTimeout(250);
    const login = async (n) => { await p.selectOption("#lg-user", { label: n }); await p.click("#lg-go"); await wait(); };
    const switchUser = async (n) => { await p.click('[data-act="menu"]'); await p.click('[data-act="switch-user"]'); await login(n); };
    const go = async (t) => { if (!(await p.locator(`#nav [data-tab="${t}"]`).isVisible())) { await p.click('[data-act="menu"]'); await p.click(`#drawer [data-tab="${t}"]`); } else await p.click(`#nav [data-tab="${t}"]`); await wait(); };
    const imp = async () => { await go("data"); await p.fill("#pt", CSV); await p.click('[data-act="paste"]'); await wait(); assert.match(await p.locator("#msg").innerText(), /4 rak/); };
    const list = async () => { await go("rak"); return p.locator("[data-rack]").evaluateAll((e) => e.map((x) => x.dataset.rack)); };
    const settings = async (sub) => { await go("set"); await p.getByRole("button", { name: sub, exact: true }).click(); await wait(); };
    const yes = async () => { await p.click('[data-dlg="yes"]'); await wait(); };

    await login("Andi"); await imp(); assert.deepEqual(await list(), CODES);
    for (const r of CODES.slice(0, 2)) { await p.click(`[data-rack="${r}"]`); await p.click('[data-act="allok"]'); await wait(); }
    assert.deepEqual(await list(), CODES.slice(2));
    for (const t of ["2026-11-30T08:00:00+07:00", "2026-12-15T08:00:00+07:00"]) {
      await p.clock.setSystemTime(new Date(t)); await imp(); assert.deepEqual(await list(), CODES.slice(2), `${freq} ${t}: hanya rak terbuka`);
    }
    await go("home"); const home = await p.locator("main").innerText();
    assert.match(home, /Mulai SO rak berikutnya \(2\)/); assert.match(home, /2\/4 rak/); await p.screenshot({ path: resolve(web, `.test-build/round-home-${freq}.png`), fullPage: true });
    /* tombol Mulai SO melompati rak yang sudah selesai */
    await go("rak"); await p.click("#fab"); assert.match(await p.locator("#shc h1").innerText(), /A1-18-A/); await p.keyboard.press("Escape");
    /* tampilan Semua: rak selesai masih bisa dibuka dan dibatalkan, walau hasilnya dari minggu lalu */
    await p.getByRole("button", { name: "Semua", exact: true }).last().click(); await wait(); assert.equal(await p.locator("[data-rack]").count(), 4);
    await p.click('[data-rack="A1-17-A"]'); await p.click('[data-act="undo"]'); await yes();
    await p.getByRole("button", { name: "Belum SO", exact: true }).click(); await wait(); assert.deepEqual(await list(), CODES.slice(1), "dibatalkan = terbuka lagi");
    /* semua selesai */
    for (const r of CODES.slice(1)) { await p.click(`[data-rack="${r}"]`); await p.click('[data-act="allok"]'); await wait(); }
    await p.clock.setSystemTime(new Date("2026-12-22T08:00:00+07:00")); await imp(); assert.deepEqual(await list(), []);
    await go("home"); assert.match(await p.locator("main").innerText(), /muncul lagi setelah Admin memulai putaran baru/); assert.equal(await p.locator("#fab").count(), 0);

    /* Admin memulai putaran baru; Batal tidak mengubah apa pun */
    await switchUser("Boss"); await settings("Area & Rak"); assert.match(await p.locator("#round").innerText(), /4 dari 4 rak/);
    await p.screenshot({ path: resolve(web, `.test-build/round-admin-${freq}.png`), fullPage: true });
    await p.click('[data-act="round-all"]'); await p.click('[data-dlg="no"]'); await wait(); assert.match(await p.locator("#round").innerText(), /4 dari 4 rak/);
    await p.clock.fastForward(1000);
    await p.click('[data-round="A1"]'); assert.match(await p.locator("#dlgc").innerText(), /4 rak/); await yes();
    assert.match(await p.locator("#round").innerText(), /0 dari 4 rak/); assert.equal(await p.locator('[data-act="round-all"]').isDisabled(), true);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("so_rak_v3")));
    assert.equal(saved.conf.areas[0].resets.length, 1); assert.equal(saved.log.filter((e) => e.a === "ok").length, 5, "riwayat utuh"); assert.match(saved.hist[0].text, /putaran baru Area A1/);
    await p.reload(); await wait(); await switchUser("Andi"); assert.deepEqual(await list(), CODES, "setelah reset (dan muat ulang) semua terbuka");

    /* pilihan perilaku lama masih tersedia */
    await p.clock.fastForward(1000); await p.click('[data-rack="A1-16-A"]'); await p.click('[data-act="allok"]'); await wait();
    await p.clock.setSystemTime(new Date("2026-12-29T08:00:00+07:00"));
    await switchUser("Boss"); await settings("Deadline"); await p.selectOption("#reopen", "cycle"); await wait();
    await settings("Area & Rak"); assert.equal(await p.locator("#round").count(), 0);
    await switchUser("Andi"); assert.deepEqual(await list(), CODES, "mode siklus: periode baru membuka semua rak");
    assert.deepEqual(errs, []); await ctx.close(); console.log(`  ✓ jadwal ${freq}`);
  }
  await browser.close(); console.log("Tes putaran SO (browser) LULUS");
})().catch((e) => { console.error(e); process.exit(1); });

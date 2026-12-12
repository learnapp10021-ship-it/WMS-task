/* Dashboard Deviasi Stock: angka ringkasan, per area, barang/rak paling menyimpang, tren harian, filter area, Excel, tanpa scroll horizontal.
   Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const X = require(process.env.XLSX_DIR || "/tmp/sj/node_modules/xlsx");
const web = resolve(__dirname, ".."), XJS = readFileSync(resolve(__dirname, "../public/vendor/xlsx.full.min.js"), "utf8"), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const P = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const rk = (a, s, n, q) => ({ area: a, status: "", items: [{ s, n, q }] });
const row = (sku, name, sys, act, x = 0) => ({ sku, name, sys, act, x });
const E = (id, t, rack, area, pic, ...rows) => ({ id, t, a: "ok", rack, area, pic, name: pic, type: "stock", rows, s: 0 });
const SEED = {
  conf: { people: [P("admin", "Admin", "admin"), P("spv", "Supervisor", "supervisor"), P("p1", "Wirja", "pic"), P("p2", "Budi", "pic")], areas: [{ code: "A1", master: 3, pic: "p1", active: true, moves: [] }, { code: "B1", master: 1, pic: "p2", active: true, moves: [] }], racks: {},
    sched: [{ id: "w", name: "SO Mingguan", freq: "mingguan", weekStart: 1, weekday: 6, time: "17:00", monthDay: 28, startDate: "", dueDate: "", target: { mode: "persen", val: 100 }, who: [], warn: 24, active: true, since: 0 }], primary: "w" },
  racks: { "A1-01-A": rk("A1", "1", "Pipa", 100), "A1-02-A": rk("A1", "1", "Pipa", 100), "A1-03-A": rk("A1", "2", "Elbow", 100), "B1-01-A": rk("B1", "3", "Tee", 50) }, rackUpd: { A1: 1, B1: 1 }, names: {}, hist: [], who: "", dev: "devA", installed: Date.parse("2026-11-01T00:00:00+07:00"),
  log: [
    E("e1", "2026-11-30T03:00:00Z", "A1-01-A", "A1", "p1", row("1", "Pipa", 100, 98)),
    E("e2", "2026-12-01T03:00:00Z", "A1-02-A", "A1", "p1", row("1", "Pipa", 100, 103), row("9", "Kran", 0, 4, 1)),
    E("e3", "2026-12-01T04:00:00Z", "A1-03-A", "A1", "p1", row("2", "Elbow", 100, 100)),
    E("e4", "2026-12-01T05:00:00Z", "B1-01-A", "B1", "p2", row("3", "Tee", 50, 0)),
  ],
};
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch(); let n = 0; const ok = (m) => { n++; console.log("  ✓ " + m); };
  for (const [tag, w, h] of [["hp", 360, 740], ["desktop", 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, timezoneId: "Asia/Jakarta", locale: "id-ID" }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.setFixedTime(new Date("2026-12-01T10:00:00+07:00"));
    await p.route("**/*", (r) => { const u = r.request().url(); return u === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : /xlsx\.full\.min\.js/.test(u) ? r.fulfill({ contentType: "text/javascript", body: XJS }) : r.abort(); });
    await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, SEED);
    const wait = (ms = 150) => p.waitForTimeout(ms);
    const login = async (name) => { await p.selectOption("#lg-user", { label: name }); await p.click("#lg-go"); await p.waitForSelector("#nav"); await wait(); };
    const tab = async (t) => { await p.evaluate((t) => document.querySelector(`#nav [data-tab="${t}"], #drawer [data-tab="${t}"]`).click(), t); await wait(300); };
    const buka = async () => { if (tag === "hp") { await p.click('header [data-act="menu"]'); await wait(250); } await tab("dev"); if (tag === "hp") { await p.keyboard.press("Escape"); await wait(200); } };
    const lebar = async (m) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag} ${m}: tanpa scroll horizontal`);
    const ringkas = async () => (await p.locator('[data-dev="ringkas"]').first().innerText()).replace(/\s+/g, " ");

    await p.goto("https://app.test/"); await login("Admin"); await buka();
    assert.match(await p.locator("main").innerText(), /Deviasi stock/);
    /* total: sistem 350, kurang 52 (2 + 50), lebih 7, deviasi 59 => 16,9% (dibulatkan ke atas) */
    let t = await ringkas(); assert.match(t, /16\.9%|16,9%/); assert.match(t, /59[\s\S]*Total deviasi/); assert.match(t, /52[\s\S]*Kurang/); assert.match(t, /7[\s\S]*Lebih/);
    assert.match(await p.locator("main").innerText(), /4\s*Rak dicek[\s\S]*3\s*Rak berdeviasi[\s\S]*-45\s*Selisih bersih/); 
    assert.equal(await p.locator("[data-dev-area]").count(), 2); assert.match(await p.locator('[data-dev-area="B1"]').innerText(), /Budi/);
    assert.match(await p.locator("#dev-item").innerText(), /Tee[\s\S]*Pipa[\s\S]*Kran/, "barang diurutkan menurut deviasi"); assert.match(await p.locator("#dev-rak").innerText(), /B1-01-A/);
    assert.equal(await p.locator("#dev-hari").count(), 1, "tren harian tampil bila lebih dari satu hari"); await lebar("deviasi");
    await p.screenshot({ path: resolve(web, `.test-build/deviasi-${tag}.png`), fullPage: true, style: "#toasts{display:none!important}" });
    ok(`${tag}: ringkasan, per area, barang, rak, dan tren benar`);

    /* filter area */
    await p.selectOption("#dev-area", "A1"); await wait(); t = await ringkas(); assert.match(t, /3%/); assert.match(t, /9[\s\S]*Total deviasi/); assert.equal(await p.locator("[data-dev-area]").count(), 1);
    await p.selectOption("#dev-area", ""); await wait();
    ok(`${tag}: filter area`);

    /* Excel rincian */
    const [d] = await Promise.all([p.waitForEvent("download"), p.click('[data-act="dev-xlsx"]')]); await wait();
    const wb = X.read(readFileSync(await d.path())), rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }); assert.match(d.suggestedFilename(), /^deviasi_stock_semua_2026-12-01\.xlsx$/);
    assert.deepEqual(rows[0], ["Rak", "Area", "PIC", "Kode Item", "Nama Item", "Sistem", "Aktual", "Selisih", "Arah", "Catatan"]);
    assert.equal(rows.length - 1, 4, "hanya baris yang berselisih"); assert.deepEqual(rows[1].slice(0, 1).concat(rows[1].slice(7, 9)), ["B1-01-A", -50, "Kurang"], "terbesar di atas");
    ok(`${tag}: unduh Excel rincian`);

    /* Supervisor melihat; PIC tidak punya tab */
    await p.click(tag === "hp" ? 'header [data-act="menu"]' : "header button:has-text('Ganti')"); if (tag === "hp") await p.click('#drawer [data-act="switch-user"]'); await wait(250);
    await login("Supervisor"); await buka(); assert.match(await ringkas(), /16\.9%|16,9%/);
    await p.click(tag === "hp" ? 'header [data-act="menu"]' : "header button:has-text('Ganti')"); if (tag === "hp") await p.click('#drawer [data-act="switch-user"]'); await wait(250);
    await login("Wirja"); assert.equal(await p.locator('[data-tab="dev"]').count(), 0, "PIC tidak melihat dashboard deviasi");
    assert.deepEqual(errs, [], `${tag}: tanpa error konsol`); ok(`${tag}: Supervisor melihat, PIC tidak`); await ctx.close();
  }
  await browser.close(); console.log(`Tes dashboard deviasi LULUS (${n} pemeriksaan)`);
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

/* Tes KPI akurasi di Dashboard (Admin & Supervisor): konsistensi angka, tata letak, tanpa error. Butuh build:offline + Playwright. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const num = (t) => { const m = /(\d+) dari (\d+)/.exec(t); return m ? [+m[1], +m[2]] : [0, 0]; };
const floor1 = (a, b) => (b ? Math.floor((a * 1000) / b) / 10 : null);
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch(); let n = 0;
  for (const [sz, w, h] of [["hp", 390, 844], ["tablet", 820, 1100], ["desktop", 1280, 900]]) for (const who of ["Admin Demo", "Supervisor Demo"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|fetching the script/.test(m.text())) errs.push(m.text()); });
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto("https://app.test/"); await p.click('[data-act="demo"]'); await p.selectOption("#lg-user", { label: who }); await p.click("#lg-go"); await p.waitForTimeout(150);
    await p.click('#nav [data-tab="dash"]:visible, #nav [data-tab="dash"]'); await p.waitForSelector("#kpi-all"); /* halaman Dashboard dimuat lazy */
    const tag = `${sz}-${who}`;
    assert.ok(await p.locator("#kpi-all").isVisible(), `${tag}: kartu semua area tampil`);
    const cards = p.locator("#kpi-area > [data-area]"), nA = await cards.count(); assert.ok(nA >= 2, `${tag}: kartu per area (${nA})`);
    const read = async (loc) => { const o = {}; for (const id of ["item", "bin"]) { const r = loc.locator(`[data-kpi="${id}"]`); const txt = await r.innerText(), pc = /([\d.]+%|–)/.exec(txt)[1]; o[id] = { pc, ok: num(txt)[0], n: num(txt)[1], txt }; } return o; };
    const sum = { item: [0, 0], bin: [0, 0] };
    for (let i = 0; i < nA; i++) {
      const k = await read(cards.nth(i));
      for (const id of ["item", "bin"]) {
        const { pc, ok, n: nn } = k[id], exp = floor1(ok, nn); assert.ok(ok <= nn, `${tag}: ${id} ok<=n`);
        assert.equal(pc, exp == null ? "–" : `${exp}%`, `${tag}: persen ${id} sesuai rincian (${ok}/${nn})`);
        if (!nn) assert.match(k[id].txt, /Belum ada rak selesai/, `${tag}: area tanpa SO`); else assert.match(k[id].txt, /Sesuai target|Waspada|Perlu tindakan/, `${tag}: label status`);
        sum[id][0] += ok; sum[id][1] += nn;
      }
      assert.equal(k.bin.n, +/(\d+)\/\d+ rak SO/.exec(await cards.nth(i).innerText())?.[1] || 0, `${tag}: jumlah bin = rak selesai SO`);
    }
    const all = await read(p.locator("#kpi-all"));
    for (const id of ["item", "bin"]) assert.deepEqual([all[id].ok, all[id].n], sum[id], `${tag}: total semua area = jumlah per area (${id})`);
    const sudah = +/(\d+)\s*Sudah SO/.exec((await p.locator("#kpi").innerText()).replace(/\n/g, " "))?.[1]; assert.equal(all.bin.n, sudah, `${tag}: bin diukur = "Sudah SO" di kartu rak`);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag}: tanpa scroll horizontal`);
    /* layar lebar: tabel (satu area satu baris, indikator item dan bin berdampingan) */
    if (w >= 1024) { const a = await cards.nth(0).locator('[data-kpi="item"]').boundingBox(), b = await cards.nth(0).locator('[data-kpi="bin"]').boundingBox(), c = await cards.nth(1).boundingBox(); assert.ok(Math.abs(a.y - b.y) < 2 && b.x > a.x, `${tag}: kolom item dan bin berdampingan`); assert.ok(c.y > a.y && c.height < 120, `${tag}: baris area ringkas (${Math.round(c.height)}px)`); }
    assert.deepEqual(errs, [], `${tag}: tanpa error konsol`);
    await p.locator("#kpi-all").scrollIntoViewIfNeeded(); await p.waitForTimeout(100); await p.screenshot({ path: resolve(web, `.test-build/dash-${tag.replace(/ Demo/, "")}.png`) }); n++; await ctx.close();
  }
  await browser.close(); console.log(`Tes dashboard LULUS (${n} skenario)`);
})().catch((e) => { console.error(e.message); process.exit(1); });

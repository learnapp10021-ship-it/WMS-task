/* Tes menu (bilah bawah di HP, sidebar di tablet/desktop) untuk 3 peran. Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), HTML = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const SIZES = { hp: [390, 844], hpkecil: [320, 640], tablet: [768, 1024], tabletL: [1024, 768], desktop: [1280, 800] };
const WHO = { Admin: "Admin Demo", Supervisor: "Supervisor Demo", PIC: "Andi" };
const EXPECT = { Admin: ["Monitor", "Dashboard", "Selisih", "Hasil", "Data", "Pengaturan"], Supervisor: ["Monitor", "Dashboard", "Selisih", "Hasil", "Riwayat"], PIC: ["Beranda", "Rak", "Hasil", "Data"] };
(async () => {
  mkdirSync(resolve(web, ".test-build"), { recursive: true });
  const browser = await chromium.launch(); let n = 0;
  for (const [sz, [w, h]] of Object.entries(SIZES)) for (const role of Object.keys(WHO)) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, locale: "id-ID", timezoneId: "Asia/Jakarta" });
    const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
    await p.route("**/*", (r) => { const u = r.request().url(); if (u === "https://app.test/") return r.fulfill({ contentType: "text/html", body: HTML }); return r.abort(); });
    await p.goto("https://app.test/"); await p.click('[data-act="demo"]'); await p.selectOption("#lg-user", { label: WHO[role] }); await p.click("#lg-go"); await p.waitForTimeout(150);
    const phone = w < 768, tag = `${sz}-${role}`, tabs = EXPECT[role], box = (s) => p.locator(s).boundingBox();
    const nb = await box("#nav"); assert.ok(nb, `${tag}: nav ada`);
    if (phone) {
      assert.ok(Math.abs(nb.y + nb.height - h) < 1 && nb.width >= w - 1, `${tag}: bilah di bawah, selebar layar`);
      const labels = await p.locator("#nav button:visible").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      const want = tabs.length > 5 ? [...tabs.slice(0, 4), "Lainnya"] : tabs; assert.deepEqual(labels, want, `${tag}: isi bilah bawah`);
      assert.equal(await p.locator('[data-act="nav-toggle"]').isVisible(), false, `${tag}: tanpa hamburger di HP`);
      assert.equal(await p.locator("#nav").evaluate((e) => getComputedStyle(e).backgroundColor), "rgb(255, 255, 255)", `${tag}: bilah bawah putih`);
      for (const b of await p.locator("#nav button:visible").all()) { const bb = await b.boundingBox(); assert.ok(bb.height >= 48 && bb.width >= 48, `${tag}: target sentuh >= 48px (${bb.width}x${bb.height})`); }
      if (tabs.length > 5) { /* Lainnya */
        await p.click('[data-act="nav-more"]'); await p.waitForTimeout(100); assert.ok(await p.locator("#more").isVisible(), `${tag}: sheet Lainnya terbuka`);
        assert.deepEqual(await p.locator("#more button").evaluateAll((e) => e.map((x) => x.textContent.trim())), tabs.slice(4), `${tag}: isi Lainnya`);
        await p.keyboard.press("Escape"); await p.waitForTimeout(80); assert.equal(await p.locator("#more").count(), 0, `${tag}: Escape menutup`);
        await p.click('[data-act="nav-more"]'); await p.click('#more [data-tab="set"]'); await p.waitForTimeout(150);
        assert.equal(await p.locator("#more").count(), 0, `${tag}: sheet tertutup setelah pilih`); assert.match(await p.locator("header").innerText(), /Pengaturan/, `${tag}: pindah ke Pengaturan`);
        assert.match(await p.locator('[data-act="nav-more"]').getAttribute("class"), /font-semibold/, `${tag}: Lainnya aktif saat tab di dalamnya`);
        await p.click('#nav [data-tab="mon"]'); await p.waitForTimeout(100);
      }
    } else {
      assert.ok(nb.x === 0 && Math.abs(nb.height - h) < 1 && nb.width < 300, `${tag}: sidebar kiri penuh tinggi`);
      assert.equal(await p.locator('[data-act="nav-more"]').isVisible(), false, `${tag}: tanpa Lainnya di layar lebar`);
      const labels = await p.locator("#nav [data-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))); assert.deepEqual(labels, tabs, `${tag}: semua menu tampil`);
      assert.equal(await p.locator('#nav [data-tab]').first().locator("span").last().isVisible(), true, `${tag}: label terlihat`);
      const w0 = (await box("#nav")).width; await p.click('[data-act="nav-toggle"]'); await p.waitForTimeout(300); const w1 = (await box("#nav")).width; assert.ok(Math.abs(w1 - w0) > 100, `${tag}: sidebar melebar/menciut (${w0}→${w1})`);
      const mb = await box("main"); assert.ok(mb.x >= 0, `${tag}: main ok`);
      if (w >= 1024) assert.ok(mb.x >= (await box("#nav")).width - 1, `${tag}: konten tidak tertutup sidebar`);
      await p.click('[data-act="nav-toggle"]'); await p.waitForTimeout(300);
    }
    /* pindah tab lewat menu & tidak ada scroll horizontal; konten tidak tertutup menu */
    for (const [k, i] of [["rak", 1], ["adj", 2]]) { const el = p.locator(`#nav [data-tab="${k}"]:visible`); if (await el.count()) { await el.click(); await p.waitForTimeout(120); assert.equal(await el.getAttribute("aria-current"), "page", `${tag}: ${k} aktif`); } }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag}: tanpa scroll horizontal`);
    if (phone) { await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(100); const lastBottom = await p.evaluate(() => { const m = document.querySelector("main"); return m.getBoundingClientRect().bottom; }); assert.ok(lastBottom <= (await box("#nav")).y + 1, `${tag}: akhir konten di atas bilah bawah`); }
    assert.deepEqual(errs, [], `${tag}: tanpa error konsol`);
    await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: resolve(web, `.test-build/nav-${tag}.png`) }); n++;
    await ctx.close();
  }
  /* FAB "Mulai SO" tidak menimpa bilah bawah */
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); const p = await ctx.newPage();
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto("https://app.test/"); await p.click('[data-act="demo"]'); await p.selectOption("#lg-user", { label: "Andi" }); await p.click("#lg-go"); await p.click('#nav [data-tab="rak"]'); await p.waitForTimeout(150);
    const f = await p.locator("#fab").boundingBox(), nb = await p.locator("#nav").boundingBox(); assert.ok(f.y + f.height <= nb.y, "FAB di atas bilah bawah"); await p.screenshot({ path: resolve(web, ".test-build/nav-fab.png") }); await ctx.close(); n++; }
  await browser.close(); console.log(`Tes menu LULUS (${n} skenario)`);
})().catch((e) => { console.error(e.message); process.exit(1); });

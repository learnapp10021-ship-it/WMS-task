/* Regresi: (1) rak dengan stok sistem desimal bisa diselesaikan, (2) filter PIC terlihat di tab Selisih.
   Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const HTML = readFileSync(resolve(__dirname, "../dist-offline/index.html"), "utf8");
const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const area = (code, pic) => ({ code, master: 0, pic, active: true, moves: [] });
const item = (s, q) => ({ s, n: "Barang " + s, q });
const done = (rack, pic) => ({ id: "e" + rack, t: new Date().toISOString(), a: "ok", rack, area: rack.slice(0, 2), pic, name: pic, type: "stock", rows: [{ sku: "9", name: "n", sys: 5, act: 3, x: 0 }] });
const SEED = { conf: { areas: [area("A1", "p_a"), area("B1", "p_b")], people: [person("p_a", "Andi", "pic"), person("p_b", "Budi", "pic"), person("p_s", "Sari", "supervisor")] },
  racks: { "A1-01-A": { area: "A1", status: "", items: [item("1", 12.5), item("2", 4)] }, "A1-02-A": { area: "A1", status: "", items: [item("3", 2.2)] }, "A1-03-A": { area: "A1", status: "", items: [item("9", 5)] }, "B1-01-A": { area: "B1", status: "", items: [item("9", 5)] } },
  log: [done("A1-03-A", "p_a"), done("B1-01-A", "p_b")], names: {}, rackUpd: {} };
(async () => {
  const browser = await chromium.launch(), p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.route("**/*", (r) => (r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort()));
  await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, SEED);
  await p.goto("https://app.test/");
  const login = async (n) => { await p.selectOption("#lg-user", { label: n }); await p.click("#lg-go"); await p.waitForTimeout(200); };
  const go = async (t) => { if (!(await p.locator(`#nav [data-tab="${t}"]`).isVisible())) { await p.click('[data-act="menu"]'); await p.click(`#drawer [data-tab="${t}"]`); } else await p.click(`#nav [data-tab="${t}"]`); await p.waitForTimeout(250); };
  const last = (rack) => p.evaluate((c) => JSON.parse(localStorage.getItem("so_rak_v3")).log.filter((e) => e.rack === c).at(-1), rack);

  await login("Andi"); await go("rak"); await p.click('[data-rack="A1-01-A"]');
  assert.equal(await p.getAttribute("#a0", "inputmode"), "decimal", "stok desimal: keyboard desimal"); assert.equal(await p.getAttribute("#a1", "inputmode"), "numeric");
  /* barang bersatuan bulat tetap wajib bulat */
  await p.fill("#a0", "12.5"); await p.fill("#a1", "3.5"); await p.click('[data-act="saveRack"]'); await p.waitForTimeout(200);
  assert.match(await p.locator("#toast").innerText(), /angka bulat/); assert.equal(await last("A1-01-A"), undefined, "tidak tersimpan");
  await p.fill("#a1", "4"); await p.fill("#a0", "-1"); await p.click('[data-act="saveRack"]'); await p.waitForTimeout(200); assert.equal(await last("A1-01-A"), undefined, "negatif ditolak");
  await p.click('[data-act="allok"]'); await p.waitForTimeout(250);
  assert.deepEqual((await last("A1-01-A")).rows.map((r) => r.act), [12.5, 4], "'Semua Sesuai' tersimpan untuk stok desimal");
  /* tombol + pada desimal tanpa galat pecahan */
  await p.click('[data-rack="A1-02-A"]'); await p.click('button[aria-label="Tambah"]'); assert.equal(await p.inputValue("#a0"), "3.2");
  await p.click('[data-act="saveRack"]'); await p.waitForTimeout(250); assert.equal((await last("A1-02-A")).rows[0].act, 3.2);
  await go("adj"); assert.match(await p.locator("main").innerText(), /3 rak selesai SO[\s\S]*?Unduh Adjustment Stock\s+2 baris/, "hanya baris berselisih milik area sendiri");

  await p.click('[data-act="menu"]'); await p.click('[data-act="switch-user"]'); await login("Sari");
  const count = async () => /(\d+) rak dengan selisih/.exec(await p.locator("main").innerText())?.[1];
  const filter = 'main select[aria-label="Filter PIC"]';
  await go("sel"); assert.equal(await p.locator(filter).count(), 1, "filter PIC terlihat di Selisih"); assert.equal(await count(), "3");
  assert.match(await p.locator("main").innerText(), /\(\+1\)/, "selisih desimal tampil bersih");
  await p.selectOption(filter, "p_b"); await p.waitForTimeout(150); assert.equal(await count(), "1");
  await go("adj"); assert.equal(await p.inputValue(filter), "p_b", "satu filter yang sama");
  await go("sel"); await p.selectOption(filter, ""); await p.waitForTimeout(150); assert.equal(await count(), "3");
  assert.deepEqual(errs, []); await browser.close(); console.log("Tes perbaikan (qty desimal, filter Selisih) LULUS");
})().catch((e) => { console.error(e); process.exit(1); });

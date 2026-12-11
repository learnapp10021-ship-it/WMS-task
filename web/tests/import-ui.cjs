/* Tes UI Import Informasi Rak sebagai Admin lewat tombol "Pilih file" dan tempel: xlsx banyak sheet, CSV berjudul, UTF-16, Windows-1252, pengaman pemangkasan.
   Butuh build:offline, Playwright, dan paket npm "xlsx" (XLSX_DIR, bawaan /tmp/sj/node_modules/xlsx). */
const { chromium } = require("playwright"); const fs = require("fs"), assert = require("node:assert/strict"), path = require("path");
const XDIR = process.env.XLSX_DIR || "/tmp/sj/node_modules/xlsx", X = require(XDIR), XJS = fs.readFileSync(path.resolve(XDIR, "dist/xlsx.full.min.js"), "utf8"), HTML = fs.readFileSync(path.resolve(__dirname, "../dist-offline/index.html"), "utf8");
const person = (id, name, role) => ({ id, name, role, active: true, pin: "", uid: "" });
const SEED = { conf: { areas: [{ code: "A1", master: 0, pic: "p_a", active: true, moves: [] }, { code: "A2", master: 0, pic: "p_a", active: true, moves: [] }], people: [person("p_a", "Andi", "pic"), person("p_adm", "Boss", "admin")] }, racks: {}, names: {}, log: [] };
const H = ["Rak", "Area", "Nama Gudang", "Kode Item", "Nama Item", "Onhand"], rows = (n, area = "A1", t = "x") => Array.from({ length: n }, (_, i) => [`${area}-${String(i + 1).padStart(2, "0")}-A`, area, "GUDANG PUSAT", `${t}${i + 100}`, `Barang ${t}${i}`, 10 + i]);
const csv = (a, d) => a.map((r) => r.join(d)).join("\n") + "\n";
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(8000); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((s) => { if (!localStorage.getItem("so_rak_v3")) localStorage.setItem("so_rak_v3", JSON.stringify(s)); }, SEED);
  await p.route("**/*", (r) => { const u = r.request().url(); if (u === "https://app.test/") return r.fulfill({ contentType: "text/html", body: HTML }); if (/xlsx\.full\.min\.js/.test(u)) return r.fulfill({ contentType: "text/javascript", body: XJS }); return r.abort(); });
  await p.goto("https://app.test/"); await p.selectOption("#lg-user", { label: "Boss" }); await p.click("#lg-go"); await p.waitForSelector("#nav");
  const nb = p.locator('#nav [data-tab="data"]:visible'); if (await nb.count()) await nb.click(); else { await p.click('header [data-act="menu"]'); await p.waitForTimeout(250); await p.locator('#drawer [data-tab="data"]').click(); } await p.waitForSelector("#f");
  const racks = async () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem("so_rak_v3")); return { n: Object.keys(d.racks).length, names: d.names }; });
  const imp = async (name, buf, wait) => { await p.setInputFiles("#f", { name, mimeType: "application/octet-stream", buffer: buf }); await p.waitForFunction((w) => new RegExp(w).test(document.querySelector("#msg")?.innerText || ""), wait, { timeout: 8000 }); return (await p.locator("#msg").innerText()).replace(/\s+/g, " "); };
  const ok = (m) => console.log("  ✓ " + m);
  /* 1. xlsx: sheet pertama = ringkasan, data di sheet ke-2 */
  { const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["LAPORAN"], ["Total", 4]]), "Ringkasan"); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["Informasi Rak 01/12"], [], H, ...rows(4, "A1", "a")]), "Data");
    const t = await imp("rak.xlsx", X.write(wb, { type: "buffer", bookType: "xlsx" }), "berhasil diimport"); assert.match(t, /4 rak \(4 baris\)/); ok("xlsx dengan sheet pertama ringkasan: data dari sheet 'Data' terbaca"); }
  /* nama barang tidak tertukar dengan 'Nama Gudang' */
  { const r = await racks(); assert.equal(r.names["a100"], "Barang a0"); ok("nama barang = 'Nama Item' (bukan 'Nama Gudang')"); }
  /* 2. CSV titik-koma dengan judul di atas */
  { const t = await imp("rak.csv", Buffer.from("LAPORAN INFORMASI RAK\n" + csv([H, ...rows(3, "A2", "c")], ";"), "utf8"), "A2: 3 rak"); assert.match(t, /3 rak \(3 baris\)/); ok("CSV titik-koma yang diawali baris judul"); }
  /* 3. UTF-16 LE + BOM (Excel 'Unicode Text'), tab */
  { const t = await imp("rak.txt", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(csv([H, ...rows(5, "A1", "u")], "\t"), "utf16le")]), "5 rak \\(5 baris\\)"); assert.match(t, /A1: 5 rak/); ok("UTF-16 LE (Excel 'Unicode Text') terbaca"); }
  /* 4. Windows-1252: nama dengan é */
  { const t = await imp("rak2.csv", Buffer.from(csv([H, ["A1-01-A", "A1", "GUDANG", "k1", "Café Kabel NYM", 7]], ";"), "latin1"), "1 rak \\(1 baris\\)"); const r = await racks(); assert.equal(r.names["k1"], "Café Kabel NYM"); ok("Windows-1252: karakter é tidak rusak"); }
  /* 5. pengaman pemangkasan: A1 sekarang 1 rak; isi 20 dulu lewat tempel, lalu impor 3 */
  { await p.fill("#pt", ""); const big = csv([H, ...rows(20, "A1", "b")], "\t"); await p.locator("#paste-box summary").count() ? await p.locator("#paste-box summary").click() : 0; await p.fill("#pt", big); await p.locator('[data-act="paste"]').click(); await p.waitForFunction(() => /20 rak \(20 baris\)/.test(document.querySelector("#msg")?.innerText || "")); assert.equal((await racks()).n >= 20, true);
    await p.setInputFiles("#f", { name: "kecil.csv", mimeType: "text/csv", buffer: Buffer.from(csv([H, ...rows(3, "A1", "k")], ";")) }); await p.waitForSelector('[data-dlg="no"]'); assert.match(await p.locator("body").innerText(), /MENGURANGI jumlah rak[\s\S]*Area A1: 20 → 3 rak/);
    await p.locator('[data-dlg="no"]').click(); await p.waitForFunction(() => /Import dibatalkan/.test(document.querySelector("#msg")?.innerText || "")); const before = await racks(); assert.ok(before.n >= 20); ok("file yang memangkas A1 dari 20 ke 3 rak: dialog peringatan, Batal = data tidak berubah");
    await p.setInputFiles("#f", { name: "kecil.csv", mimeType: "text/csv", buffer: Buffer.from(csv([H, ...rows(3, "A1", "k")], ";")) }); await p.waitForSelector('[data-dlg="yes"]'); await p.locator('[data-dlg="yes"]').click(); await p.waitForFunction(() => /3 rak \(3 baris\)/.test(document.querySelector("#msg")?.innerText || "")); ok("'Lanjutkan import' menerapkan pemangkasan"); }
  /* 6. kolom wajib hilang: pesan jelas */
  { const t = await imp("salah.csv", Buffer.from("Gudang;Barang\nX;Y\n"), "Kolom"); assert.match(t, /Kolom Rak tidak ditemukan/); ok("file tanpa kolom Rak: pesan jelas"); }
  assert.deepEqual(errs, []); await b.close(); console.log("Tes import (UI) LULUS");
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

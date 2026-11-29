/* E2E paritas: skenario UI yang sama dijalankan di HTML asli dan di build React, lalu data & tampilan dibandingkan.
   Library Excel diganti tiruan; host window.claude ditiru di memori. Butuh: npm run build:offline, Playwright + Chromium. */
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const web = resolve(__dirname, ".."), OLD = readFileSync(resolve(web, "../SO_Rak_WMS (1).html"), "utf8"), NEW = readFileSync(resolve(web, "dist-offline/index.html"), "utf8");
const XLSX = "window.__x=[];window.XLSX={utils:{aoa_to_sheet:a=>{window.__x.push(a);return{}},book_new:()=>({}),book_append_sheet(){}},write:()=>new Uint8Array([1])}";
const HOST = `(()=>{const S=window.__db={},subs=[];const snapD=p=>({exists:p in S,data:()=>structuredClone(S[p]),metadata:{fromCache:false}});
 const snapC=c=>({docs:Object.keys(S).filter(k=>k.startsWith(c+"/")).sort().map(k=>({id:k.slice(c.length+1),data:()=>structuredClone(S[k])})),metadata:{fromCache:false}});
 const fire=()=>setTimeout(()=>subs.forEach(f=>f()),0);let n=0;
 const col=c=>({orderBy(){return this},limit(){return this},onSnapshot(f){const g=()=>f(snapC(c));subs.push(g);setTimeout(g,0)},add:async v=>{S[c+"/h"+(n++)]=structuredClone(v);fire()}});
 const db={doc:p=>({get:async()=>snapD(p),set:async v=>{S[p]=structuredClone(v);fire()},onSnapshot(f){const g=()=>f(snapD(p));subs.push(g);setTimeout(g,0)}}),collection:col};
 const user={id:async()=>"u1",isOwner:async()=>true,canEdit:async()=>true,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:"Pemilik"}]))};
 window.claude={use:async k=>k==="db"?db:k==="user"?user:null}})()`;

async function scenario(browser, isNew, host) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, timezoneId: "Asia/Jakarta", locale: "id-ID" });
  const p = await ctx.newPage(), errors = [], snaps = {}; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|fetching the script/.test(m.text())) errors.push(m.text()); });
  await p.clock.setFixedTime(new Date("2026-11-28T12:00:00+07:00"));
  await p.addInitScript({ content: `let s=1;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{window.__clip=t}}});${host ? HOST : ""}` });
  await p.route("**/*", (r) => { const u = r.request().url(); if (u === "https://app.test/") return r.fulfill({ contentType: "text/html", body: isNew ? NEW : OLD }); if (u.includes("xlsx")) return r.fulfill({ contentType: "text/javascript", body: XLSX }); return r.abort(); });
  await p.goto("https://app.test/");
  const wait = () => p.waitForTimeout(80);
  const btn = async (text, scope = "body") => { await p.locator(scope).getByRole("button", { name: text }).first().click(); await wait(); };
  const nav = async (t) => { /* baru: di HP tab ke-5 dst. ada di drawer ☰ */
    const re = new RegExp("^" + t), inBar = p.locator("nav").getByRole("button", { name: re }).first();
    if (isNew && !(await inBar.isVisible())) { await p.click('header [data-act="menu"]'); return btn(re, "#drawer"); }
    return btn(re, "nav");
  };
  const sub = (t) => btn(new RegExp("^" + (isNew && t === "PIC" ? "Pengguna" : t) + "$"), "main");
  const yes = async () => { await p.locator("#dlgc button").last().click(); await wait(); };
  /* aplikasi lama: tombol per pengguna + dialog PIN; React: formulir pilih pengguna + PIN */
  const login = async (name, pin) => {
    if (!isNew) return btn(new RegExp("^" + name), "main");
    const v = await p.locator("#lg-user option").evaluateAll((o, n) => o.find((x) => x.textContent.startsWith(n))?.value, name); assert.ok(v, "pengguna " + name);
    await p.selectOption("#lg-user", v); if (pin) await p.fill("#lg-pin", pin); await p.click("#lg-go"); await p.waitForTimeout(200);
  };
  const logout = async () => { if (!isNew) return btn("Ganti", "header"); await p.click('header [data-act="menu"]'); await p.click('[data-act="switch-user"]'); await wait(); };
  const norm = (s) => s.replace(/p_(?!wirja|dede|darto|trsmadi|saefurrohman|rosadi|encup|syaiful|kelik|saepulloh|nopian)[a-z0-9]{8,}/g, "p_NEW").replace(/"s[a-z0-9]{8,}"/g, '"sNEW"').replace(/\bs[a-z0-9]{10,}\b/g, "sNEW");
  const data = async (k) => { await p.waitForTimeout(450); /* React menggabung tulisan localStorage (jeda 300 ms) */ const d = await p.evaluate(() => JSON.parse(localStorage.getItem("so_rak_v3"))); delete d.dev; d.log.forEach((e) => (e.id = "ID")); const x = { d, db: host ? await p.evaluate(() => { const o = {}; Object.entries(window.__db).forEach(([key, v]) => { const c = structuredClone(v); (c.entries || []).forEach((e) => (e.id = "ID")); o[key.replace(/^(so_log\/\d{4}-\d\d-\d\d_[^_]+(?:_[a-z]+)*)_[a-z0-9]{10,}_/, "$1_DEV_")] = c; }); return o; }) : null }; snaps[k] = JSON.parse(norm(JSON.stringify(x))); };
  /* beda tampilan yang DISENGAJA dibuang dari kedua sisi; selain ini teks halaman harus identik */
  const UI_ONLY = [/Pilih file (?=Atau tempel)/, /Master item \(Supabase\) .*?Muat ulang master /, /Rak yang sudah SO muncul lagi .*?Riwayat pekerjaan tidak dihapus\./, /Siklus utama menentukan .*?Riwayat pekerjaan tidak dihapus\./,
    / pada siklus ini(?=\. Unduh)|\. Rak muncul lagi setelah Admin memulai putaran baru/, /(Status rak diulang otomatis .*?\)\.|Rak yang sudah SO tidak muncul lagi, .*?putaran baru\.) /, /Semua PIC (?:(?!rak dengan).)*(?=\d+ rak dengan selisih)/];
  const view = async (k) => { await p.waitForFunction(() => !/Memuat…/.test(document.querySelector("main").innerText)); await p.waitForTimeout(250); /* halaman lazy + pencarian debounce */ snaps["view:" + k] = (await p.locator("main").innerText()).replace(/\s+/g, " ").replace("Ringkasan Tugas rak ", "").replace("Pengguna PIC Assignment Area & Rak ", "PIC Area & Rak ").replace("Semua Admin Supervisor PIC ", ""); snaps["view:" + k] = UI_ONLY.reduce((s, re) => s.replace(re, ""), snaps["view:" + k]).trim(); };
  const file = async (label) => { const [d] = await Promise.all([p.waitForEvent("download"), btn(label, "main")]); snaps["file:" + label] = { name: d.suggestedFilename(), rows: await p.evaluate(() => window.__x.at(-1) ?? null) }; return d; };

  await login("Admin"); await view("mon-empty"); await nav("Data");
  await p.fill("#pt", 'Rak\tArea\tKode Item\tNama Item\tOnhand\tStatus\tSinyal\tBooking Susun\nA1-01-A\tA1\t111\t"Pipa PVC, 3 inch"\t1.234\tTerisi\tMerah\t1\nA1-02-A\tA1\t222\tElbow\t12\tTerisi\tHijau\t\nA1-03-A\tA1\t333\tTee\t5\t\t\t\nA2-01-A\tA2\t444\tSock\t8\t\t\t\nB1-01-A\tB1\t555\tKlem\t2\t\t\t\nZZ-1\t\t1\tx\t1\t\t\t');
  await btn("Proses data", "main"); await view("import");
  /* pengaturan */
  await nav("Pengaturan"); await sub("PIC"); await btn("+ Tambah pengguna"); await btn("Simpan", "#shc"); await p.fill("#fn", "Budi"); await p.fill("#fp", "12"); await btn("Simpan", "#shc"); await p.fill("#fp", "1234"); await p.locator("#fa label.ck", { hasText: /^E(?![0-9])/ }).click(); await btn("Simpan", "#shc"); await view("users"); await data("addUser");
  await sub("Area & Rak"); await p.selectOption("#own_A2", "p_dede"); await wait(); await p.locator("#dlgc button").first().click(); await wait(); assert.equal(await p.inputValue("#own_A2"), "p_wirja", "batal pindah area");
  await p.selectOption("#own_A2", "p_dede"); await wait(); await yes(); await data("reassign");
  await btn("+ Tambah area"); await p.fill("#fc", "z9"); await p.fill("#fm", "3"); await p.selectOption("#fo", "p_wirja"); await btn("Simpan", "#shc");
  await btn("+ Tambah rak"); await p.fill("#fc", "a1-09-b"); await p.selectOption("#fo", "A1"); await btn("Simpan", "#shc");
  await p.fill("#rq", "A1-03"); await btn(/A1-03-A/, "#rl"); await p.locator("#shc label.ck").click(); await btn("Simpan", "#shc"); await data("areas");
  await sub("Deadline"); await btn("+ Tambah deadline"); await p.fill("#dn", "Harian"); await p.selectOption("#df", "harian"); await p.selectOption("#dm", "rak"); await p.fill("#dv", "2"); await btn("Simpan", "#shc");
  await btn("+ Tambah deadline"); await p.fill("#dn", "Sementara"); await btn("Simpan", "#shc"); await btn(/^Sementara/, "main"); await btn("Hapus deadline", "#shc"); await yes();
  await btn(/^SO Mingguan/, "main"); await p.selectOption("#dwd", "0"); await p.fill("#dw", "48"); await btn("Simpan", "#shc"); await view("deadlines"); await data("due");
  await sub("File"); await p.fill("#j_loc", "C-BARU"); await btn("Simpan", "main"); await data("fileCfg");
  await sub("Akses"); await p.waitForTimeout(200); await view("access");
  await sub("Riwayat"); await view("settings-history"); await file("Unduh riwayat perubahan (Excel)");
  /* PIC */
  await logout(); await login("wirja"); await view("home"); await nav("Rak"); await view("racks");
  await p.fill("#q", "elbow"); await wait(); await view("search"); await p.fill("#q", "");
  await btn(/A1-01-A/, "main"); await p.fill("#a0", "-1"); await btn("Simpan hasil rak ini", "#shc"); await p.fill("#a0", "1200"); await btn("Tambah", "#shc"); assert.equal(await p.inputValue("#a0"), "1201"); await btn("Simpan hasil rak ini", "#shc");
  await btn("Mulai SO", "body"); await btn(/Barang lain/, "#shc"); if (isNew) await btn("Ketik kode manual", "#dlgc"); /* React: daftar pilih dulu */ await p.fill("#dlgi", "999"); await p.keyboard.press("Enter"); await wait(); await p.fill("#a1", "3"); await btn("Simpan hasil rak ini", "#shc"); await yes(); /* kosong = 0 */ await yes(); /* info tipe Item */
  await btn(/Semua Sesuai|Rak kosong/, "#shc"); await p.keyboard.press("Escape"); await wait();
  await btn(/^Semua$/, isNew ? 'main [aria-label="Status SO"]' : "main >> .chips >> nth=1"); await btn(/A1-01-A/, "main"); assert.equal(await p.inputValue("#a0"), "1201"); await btn("Batalkan SO rak ini", "#shc"); await yes(); await data("so");
  await btn(/A1-01-A/, "main"); await btn("Kurangi", "#shc"); await btn("Simpan hasil rak ini", "#shc");
  await nav("Beranda"); await view("home-after"); await nav("Hasil"); await view("results");
  for (const l of ["Unduh Adjustment Stock", /Item 1/, /Item 2/]) await file(l);
  await btn("Salin", "main"); snaps.clip = await p.evaluate(() => window.__clip);
  /* supervisor */
  await logout(); await login("Supervisor"); await view("monitor"); await nav("Selisih"); await view("diff"); await nav("Riwayat"); await view("history"); await file("Unduh riwayat pekerjaan (Excel)");
  /* cadangan, hapus, pulihkan */
  await logout(); await login("Admin"); await nav("Data"); const bk = await file("Unduh cadangan"); const path = await bk.path(), json = JSON.parse(readFileSync(path, "utf8")); json.log.forEach((e) => (e.id = "ID")); snaps.backup = JSON.parse(norm(JSON.stringify(json)));
  const raw = readFileSync(path);
  await btn("Hapus data di HP ini", "main"); await yes(); await p.waitForTimeout(400); await data("wiped"); if (host) await login("Admin").catch(() => {});
  await nav("Data"); await p.setInputFiles("#rs", { name: "b.json", mimeType: "application/json", buffer: raw }); await wait(); await yes(); await yes(); await p.waitForTimeout(200); await data("restored");
  await p.setInputFiles("#rs", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("{") }); await wait(); snaps.badBackup = await p.locator("#dlgc").innerText(); await yes();
  await p.setInputFiles("#f", { name: "r.csv", mimeType: "text/csv", buffer: Buffer.from('Rak;Kode Item;Onhand\nA1-05-A;777;"1,5"') }); await p.waitForTimeout(200); await view("csv");
  await nav("Pengaturan"); await sub("PIC"); await btn(/^dede/, "main"); await btn("Nonaktifkan", "#shc"); await p.selectOption("#dlgi", "p_darto"); await yes(); await data("offPic");
  await btn(/^dede/, "main"); await btn("Aktifkan kembali", "#shc"); await data("onPic");
  await p.locator("main button.rk", { hasText: /^Admin/ }).click(); await wait(); await btn("Nonaktifkan", "#shc"); await btn("Tutup", "#shc");
  /* PIN */
  await logout();
  if (host) await login("Budi"); /* pemilik aplikasi: tanpa PIN */
  else if (isNew) { await login("Budi", "9999"); assert.match(await p.locator("#lg-err").innerText(), /PIN salah/); await login("Budi", "1234"); }
  else { await login("Budi"); await p.fill("#dlgi", "9999"); await yes(); assert.equal(await p.locator("main").getByRole("button", { name: /^Budi/ }).count(), 1, "PIN salah: tetap di login"); await login("Budi"); await p.fill("#dlgi", "1234"); await yes(); }
  await view("budi");
  await p.reload(); await p.waitForTimeout(200); await view("reload"); await data("final");

  if (isNew && !host) { /* halaman baru */
    await logout(); await login("Admin"); mkdirSync(resolve(web, ".test-build"), { recursive: true });
    const shot = (n) => p.screenshot({ path: resolve(web, `.test-build/${n}.png`) });
    await shot("monitor"); await btn("Tugas rak", "main"); assert.match(await p.locator("#tasks").innerText(), /Belum SO/); await btn(/^Selesai \(/, "main"); assert.match(await p.locator("#tasks").innerText(), /A1-09-B[\s\S]*Selesai[\s\S]*oleh wirja/); await btn(/^Selisih \(0\)/, "main"); assert.match(await p.locator("#tasks").innerText(), /Tidak ada rak/); await btn(/^Selesai \(/, "main"); await shot("tasks");
    await nav("Dashboard"); assert.match(await p.locator("#kpi").innerText(), /Total rak/); await shot("dashboard");
    await nav("Pengaturan"); await sub("PIC"); await btn(/^Supervisor$/, "main"); assert.equal(await p.locator("main button.rk").count(), 1); await p.locator("main").getByLabel("Cari pengguna").fill("zzz"); assert.equal(await p.locator("main button.rk").count(), 0); await shot("users");
    await btn(/^PIC$/, 'main [aria-label="Menu pengaturan"]'); await btn("+ Tambah PIC", "main"); assert.equal(await p.inputValue("#fr"), "pic"); await shot("sheet"); await btn("Tutup", "#shc");
    await sub("Assignment"); await shot("assign"); await p.selectOption("#own_B1", "p_wirja"); await wait(); await yes(); assert.equal(await p.inputValue("#own_B1"), "p_wirja");
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "tidak ada scroll horizontal");
    await p.setViewportSize({ width: 1280, height: 800 }); await nav("Dashboard"); await shot("desktop"); await p.emulateMedia({ colorScheme: "dark" }); await shot("dark");
  }
  await ctx.close(); return { snaps, errors };
}
(async () => {
  const browser = await chromium.launch(); let failed = 0;
  for (const host of [false, true]) {
    const mode = host ? "host tiruan (db)" : "mode lokal";
    const a = await scenario(browser, false, host).catch((e) => { throw new Error(`[asli, ${mode}] ${e.message}`); });
    const b = await scenario(browser, true, host).catch((e) => { throw new Error(`[react, ${mode}] ${e.message}\n${e.stack.split("\n").filter((l) => l.includes("e2e.cjs")).join("\n")}`); });
    const keys = Object.keys(a.snaps); let ok = 0;
    for (const k of keys) { try { assert.deepStrictEqual(b.snaps[k], a.snaps[k]); ok++; } catch (e) { failed++; const x = JSON.stringify(a.snaps[k]) || "", y = JSON.stringify(b.snaps[k]) || ""; let i = 0; while (x[i] === y[i] && i < x.length) i++; console.log(`BEDA [${mode}] ${k} (mulai karakter ${i})\n asli : ${x.slice(Math.max(0, i - 250), i + 350)}\n react: ${y.slice(Math.max(0, i - 250), i + 350)}`); } }
    if (a.errors.length || b.errors.length) { failed++; console.log("error halaman", { asli: a.errors, react: b.errors }); }
    console.log(`${mode}: ${ok}/${keys.length} snapshot identik`);
  }
  await browser.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });

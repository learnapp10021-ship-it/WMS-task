/* Audit keterbacaan di HP (data demo, semua halaman PIC/Supervisor/Admin): kontras teks (WCAG AA: 4,5:1; teks besar 3:1) dan ukuran huruf minimum.
   Cetak pelanggaran unik; --strict = gagal bila ada. Butuh build:offline + Playwright. */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const HTML = fs.readFileSync(path.resolve(__dirname, "../dist-offline/index.html"), "utf8"), STRICT = process.argv.includes("--strict"), MINPX = 12;
const ROLES = [["pic", "Andi", ["home", "rak", "adj", "data"]], ["supervisor", "Supervisor Demo", ["mon", "dash", "sel", "adj", "eye", "hist"]], ["admin", "Admin Demo", ["mon", "dash", "sel", "adj", "eye", "data", "set"]]];
const scan = () => {
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (e) => { let stack = []; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n), c = parse(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) base = over(c, base); return base; };
  const out = [], seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) {
    const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!e || e.closest("script,style,#demobar,[aria-hidden='true']")) continue;
    const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) continue; const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const fg0 = parse(s.color); if (!fg0) continue; const bg = bgOf(e), fg = over({ ...fg0, a: fg0.a * (+s.opacity || 1) }, bg), L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(s.fontSize), bold = +s.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold), need = large ? 3 : 4.5;
    const dis = e.closest("button:disabled,[disabled],[aria-disabled='true']"); /* teks nonaktif dikecualikan dari WCAG */
    const key = `${t.slice(0, 40)}|${e.tagName}|${e.className}`; if (seen.has(key)) continue; seen.add(key);
    if ((!dis && ratio < need) || px < 12) out.push({ txt: t.slice(0, 44), ratio: +ratio.toFixed(2), need, px, cls: (e.className || "").toString().slice(0, 36), fg: s.color, dis: !!dis });
  }
  return out;
};
(async () => {
  const b = await chromium.launch(), all = new Map();
  for (const [role, who, tabs] of ROLES) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(6000);
    await p.route("**/*", (r) => r.request().url() === "https://app.test/" ? r.fulfill({ contentType: "text/html", body: HTML }) : r.abort());
    await p.goto("https://app.test/"); await p.waitForSelector("#lg-user"); const rec = async (where) => { for (const e of await p.evaluate(scan)) { const k = `${e.txt}|${e.cls}`; if (!all.has(k)) all.set(k, { role, where, ...e }); } };
    await rec("login"); await p.click('[data-act="demo"]'); await p.selectOption("#lg-user", { label: who }); await p.click("#lg-go"); await p.waitForSelector("#nav"); await p.waitForTimeout(4300);
    for (const t of tabs) { const nb = p.locator(`#nav [data-tab="${t}"]:visible`); if (await nb.count()) await nb.click(); else { await p.click('header [data-act="menu"]'); await p.waitForTimeout(250); await p.locator(`#drawer [data-tab="${t}"]`).click(); } await p.waitForTimeout(400); await rec("tab:" + t); }
    await ctx.close(); }
  await b.close(); const list = [...all.values()].sort((a, c) => a.ratio - c.ratio);
  console.log(`Pelanggaran unik: ${list.length}`); for (const e of list) console.log(`${String(e.ratio).padEnd(5)} (min ${e.need}) ${String(e.px).padEnd(5)}px  ${e.role.padEnd(10)} ${e.where.padEnd(11)} "${e.txt}"  .${e.cls}`);
  if (STRICT && list.length) process.exit(1);
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });

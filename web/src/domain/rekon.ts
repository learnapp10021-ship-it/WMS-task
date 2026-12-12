/* Rekonsiliasi dua daftar berdasarkan nomor dokumen (kunci), kode item, dan qty. Logikanya diambil dari tab Clearing di App_Reporting2026
   (clMatch/clAnalisa): cocok per nomor, qty beda, kode item beda, nomor tidak ada / hanya ada di pembanding, deteksi salah ketik nomor (mirip),
   angka nol di depan hilang, beda satuan (ikat vs pcs) dengan pola otomatis, input ganda, dan analisa kemungkinan penyebab.
   Murni (tanpa DOM) supaya bisa diuji. A = data di aplikasi (mis. Pra RO), B = file pembanding yang diunggah. */
export interface RA { key: string; kode: string; nama: string; qty: number | null; ref: string }
export interface RB { key: string; kode: string; qty: number | null; tgl: number | null; row: number; unit: string }
export type RK = "ok" | "no" | "of";
export interface Hist { row: number; tgl: number | null; q: number | null }
export interface RX {
  k: RK; key: string; a: RA | null; cur: RB | null; prev: Hist | null; hist: Hist[]; q1: number | null; q2: number | null; qd: boolean;
  conv: { f: number; auto: boolean; n: number } | null; convSug: { f: number; n: number } | null; idf: boolean; ui: string; ci: string;
  dup: number; ni: boolean; lz: boolean; fx: { to: string; auto: boolean } | null; mirip: string; mc: string; where: { h: string; r: number } | null; ik: string; unit: string;
}
const low = (x: unknown) => String(x ?? "").trim().toLowerCase();
/* kunci dibandingkan tanpa spasi, tanda petik depan, huruf besar/kecil */
export const normKey = (x: unknown) => String(x ?? "").trim().replace(/^'/, "").replace(/\s+/g, "").toUpperCase();
/* angka nol di depan yang hilang (format angka di Excel): "037333" cocok dengan "37333" */
const unz = (k: string) => (/^0+\d+$/.test(k) ? k.replace(/^0+/, "") : k);
export const qtyN = (v: unknown): number | null => {
  if (v == null || v === "") return null; let t = String(v).trim(); if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "").replace(",", "."); else t = t.replace(/,/g, ".");
  const n = parseFloat(t); return Number.isNaN(n) ? null : n;
};
/* mirip: panjang sama, beda 1 karakter, atau dua karakter bersebelahan tertukar */
export const nearKey = (a: string, b: string) => {
  if (a.length !== b.length || a === b) return false; let d = 0, p = -1;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { d++; if (d === 1) p = i; if (d > 2) return false; }
  return d === 1 || (d === 2 && a[p] === b[p + 1] && a[p + 1] === b[p]);
};
const eq = (x: number | null, y: number | null) => x != null && y != null && Math.abs(x - y) <= 1e-6;

export interface RekonOpts { elsewhere?: Map<string, { h: string; r: number }>; fixed?: Record<string, string>; units?: Record<string, number> }
export interface RekonResult { ok: RX[]; no: RX[]; of: RX[]; qd: RX[]; idf: RX[]; lz: RX[]; fx: RX[]; conv: RX[]; full: RX[]; nB: number }
export function rekon(A: RA[], B: RB[], o: RekonOpts = {}): RekonResult {
  const M = new Map<string, RB[]>(), Mz = new Map<string, RB[]>(), push = (m: Map<string, RB[]>, k: string, r: RB) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  B.forEach((r) => { const k = normKey(r.key); if (!k) return; push(M, k, r); if (/^\d+$/.test(k)) push(Mz, unz(k), r); });
  const newest = (a: RB[]) => a.reduce((b, r) => (r.tgl != null && (b.tgl == null || r.tgl >= b.tgl) ? r : b), a[a.length - 1]);
  const hist = (a: RB[]): Hist[] => a.map((r) => ({ row: r.row, tgl: r.tgl, q: r.qty })).sort((p, q) => (p.tgl != null && q.tgl != null ? p.tgl - q.tgl : 0) || p.row - q.row);
  const aKeys = new Map<string, RA>(); A.forEach((a) => { const k = normKey(a.key); if (k && !aKeys.has(k)) aKeys.set(k, a); });
  const keys = [...M.keys()], used = (k: string) => aKeys.has(k);
  /* saran salah ketik: hanya bila nomor mirip belum terpakai di A dan item-nya tidak bertentangan */
  const mirip = (a: RA, k0: string) => {
    const ui = low(a.kode); let best: { k: string; rank: string; w: number; qe: boolean } | null = null;
    keys.forEach((k) => {
      if (used(k) || !nearKey(k, k0)) return; const r = newest(M.get(k)!);
      if (ui && low(r.kode) && low(r.kode) !== ui) return;
      const same = !!ui && low(r.kode) === ui, qe = eq(a.qty, r.qty), rank = same ? "item sama" : qe ? "qty sama" : "belum terverifikasi", w = same ? 2 : qe ? 1 : 0;
      if (!best || w > best.w || (w === best.w && qe && !best.qe)) best = { k, rank, w, qe };
    });
    return best as { k: string; rank: string; w: number; qe: boolean } | null;
  };
  const auto: Record<string, string> = {};
  { const cand: Record<string, string[]> = {};
    A.forEach((a) => { const k = normKey(a.key); if (!k || M.has(k) || Mz.has(unz(k)) || (o.fixed?.[k] && M.has(o.fixed[k]))) return; const b = mirip(a, k); if (b && b.rank === "item sama" && b.qe) (cand[b.k] ||= []).push(k); });
    Object.keys(cand).forEach((k) => { if (cand[k].length === 1) auto[cand[k][0]] = k; }); }
  const ok: RX[] = [], no: RX[] = [], fixedTo = new Set<string>();
  const blank = (k: RK, key: string, a: RA | null): RX => ({ k, key, a, cur: null, prev: null, hist: [], q1: a?.qty ?? null, q2: null, qd: false, conv: null, convSug: null, idf: false, ui: a?.kode || "", ci: "", dup: 0, ni: false, lz: false, fx: null, mirip: "", mc: "", where: null, ik: low(a?.kode), unit: "" });
  const aN = new Map<string, number>(); A.forEach((a) => { const k = normKey(a.key); aN.set(k, (aN.get(k) || 0) + 1); });
  A.forEach((a) => {
    const key = normKey(a.key); if (!key) return;
    let hit = M.get(key), lz = false, fx: RX["fx"] = null;
    if (!hit && Mz.get(unz(key))) { hit = Mz.get(unz(key)); lz = true; }
    if (!hit && o.fixed?.[key] && M.get(o.fixed[key])) { hit = M.get(o.fixed[key]); fx = { to: o.fixed[key], auto: false }; fixedTo.add(o.fixed[key]); }
    if (!hit && auto[key] && M.get(auto[key])) { hit = M.get(auto[key]); fx = { to: auto[key], auto: true }; fixedTo.add(auto[key]); }
    if (!hit) {
      const x = blank("no", key, a), el = o.elsewhere?.get(key); if (el) x.where = el; else { const b = mirip(a, key); if (b) { x.mirip = b.k; x.mc = b.rank; } }
      no.push(x); return;
    }
    const ui = low(a.kode), same = ui ? hit.filter((r) => low(r.kode) === ui) : [];
    /* dokumen berisi banyak barang: barang ini tidak ada di pembanding (bukan salah item) */
    if (ui && !same.length && hit.some((r) => low(r.kode)) && ((aN.get(key) || 0) > 1 || hit.length > 1)) { const x = blank("no", key, a); x.ni = true; no.push(x); return; }
    const sub = same.length ? same : hit, nw = newest(sub), h = hist(sub);
    const cur = h.find((z) => z.row === nw.row) || h[h.length - 1], pi = h.indexOf(cur), pv = pi > 0 ? h[pi - 1] : null, q1 = a.qty, q2 = cur ? cur.q : null;
    const x = blank("ok", key, a); x.cur = nw; x.prev = pv; x.hist = h; x.q1 = q1; x.q2 = q2; x.dup = sub.length; x.lz = lz; x.fx = fx; x.ci = nw.kode; x.unit = nw.unit;
    x.idf = !!(nw.kode && a.kode && low(nw.kode) !== low(a.kode)); x.ik = low(a.kode || nw.kode);
    x.qd = q1 != null && q2 != null && Math.abs(q1 - q2) > 1e-6;
    if (x.qd) { const cv = x.ik && o.units?.[x.ik]; if (cv && Math.abs(q1! - q2! * cv) <= Math.max(1e-6, Math.abs(q1!) * 1e-9)) { x.conv = { f: cv, auto: false, n: 0 }; x.qd = false; } }
    if (x.qd && q1! > 0 && q2! > 0) {
      const r = q1! / q2!; if (r >= 2 && r <= 10000 && Math.abs(r - Math.round(r)) < 1e-9) x.convSug = { f: Math.round(r), n: 0 };
      else { const r2 = q2! / q1!; if (r2 >= 2 && r2 <= 10000 && Math.abs(r2 - Math.round(r2)) < 1e-9) x.convSug = { f: 1 / Math.round(r2), n: 0 }; }
    }
    ok.push(x);
  });
  { const pc: Record<string, number> = {}; ok.forEach((x) => { if (x.convSug && x.ik) { const kk = x.ik + "|" + x.convSug.f; pc[kk] = (pc[kk] || 0) + 1; } }); ok.forEach((x) => { if (x.convSug && x.ik) x.convSug.n = pc[x.ik + "|" + x.convSug.f]; }); }
  /* pola satuan otomatis: barang ini selalu selisih dengan faktor yang sama di >= 2 dokumen dan tidak pernah cocok/selisih lain → dianggap beda satuan */
  { const st: Record<string, { same: number; oth: number; r: Record<number, number> }> = {};
    ok.forEach((x) => { if (!x.ik || x.conv) return; const t = st[x.ik] ||= { same: 0, oth: 0, r: {} }; if (!x.qd) t.same++; else if (x.convSug) t.r[x.convSug.f] = (t.r[x.convSug.f] || 0) + 1; else t.oth++; });
    ok.forEach((x) => { if (!x.qd || !x.convSug || !x.ik) return; const t = st[x.ik]; if (Object.keys(t.r).length === 1 && t.r[x.convSug.f] >= 2 && t.same === 0 && t.oth === 0) { x.conv = { f: x.convSug.f, auto: true, n: t.r[x.convSug.f] }; x.qd = false; x.convSug = null; } }); }
  /* hanya di pembanding: nomor numerik yang tidak ada di A tetapi jatuh di rentang nomor A dengan panjang digit yang sama */
  const rng: Record<number, [number, number]> = {};
  aKeys.forEach((_, k) => { if (!/^\d+$/.test(k)) return; const n = +k, r = rng[k.length] ||= [n, n]; if (n < r[0]) r[0] = n; if (n > r[1]) r[1] = n; });
  const of: RX[] = [];
  M.forEach((rows, k) => { if (aKeys.has(k) || fixedTo.has(k) || !/^\d+$/.test(k)) return; const r = rng[k.length], n = +k; if (!r || n < r[0] || n > r[1]) return; const nw = newest(rows), x = blank("of", k, null); x.cur = nw; x.q2 = nw.qty; x.ci = nw.kode; x.dup = rows.length; of.push(x); });
  of.sort((a, b) => +b.key - +a.key);
  return { ok, no, of, qd: ok.filter((x) => x.qd), idf: ok.filter((x) => x.idf), lz: ok.filter((x) => x.lz), fx: ok.filter((x) => x.fx), conv: ok.filter((x) => x.conv), full: ok.filter((x) => !x.qd), nB: M.size };
}
const fmt = (n: number | null) => (n == null ? "-" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(n));
/* kemungkinan penyebab, urutan sama dengan Clearing; maksimal 4 */
export function analisa(x: RX): string[] {
  const A: string[] = [];
  if (x.k === "no") {
    if (x.ni) return ["nomor dokumen ada di pembanding, tetapi barang ini tidak ada di barisnya → belum diproses atau beda kode item"];
    if (x.where) A.push(`nomor ini ADA di file pembanding pada kolom “${x.where.h}” baris ${x.where.r}, bukan di kolom nomor yang dipilih → pilih kolom itu atau cek format nomor`);
    else if (x.mirip && x.mc !== "belum terverifikasi") A.push(`mirip nomor ${x.mirip} di pembanding (${x.mc}) → kemungkinan salah ketik nomor`);
    else if (x.mirip) A.push(`ada nomor mirip ${x.mirip} di pembanding, tetapi item/qty belum bisa dipastikan → cek manual, belum tentu salah ketik`);
    else A.push("nomor ini tidak ditemukan di file pembanding (sudah dicari di semua kolom) → belum diproses atau belum tercatat");
    return A.slice(0, 3);
  }
  if (x.k === "of") return ["nomor ada di file pembanding dalam rentang nomor data aplikasi, tetapi belum ada di aplikasi → belum diimpor atau diinput"];
  const q1 = x.q1, q2 = x.q2;
  if (x.qd && q1 != null && q2 != null) {
    const df = q2 - q1, rt = q1 > 0 ? q2 / q1 : 0;
    if (x.convSug) { const f = x.convSug.f; A.push(`qty aplikasi ${fmt(q1)} = qty pembanding ${fmt(q2)}${f >= 1 ? " × " + fmt(f) : " ÷ " + fmt(Math.round(1 / f))} → kemungkinan beda SATUAN (ikat/pack vs pcs)${x.convSug.n > 1 ? ` (pola sama di ${x.convSug.n} dokumen)` : ""}`); }
    if (x.prev && eq(x.prev.q, q1)) A.push("qty aplikasi = qty pembanding sebelumnya → data aplikasi belum memakai revisi terbaru");
    if (q2 === 0) A.push("qty di pembanding 0 → cek apakah qty belum diinput");
    else if (q1! > 0 && (Math.abs(rt - 10) < 0.001 || Math.abs(rt - 0.1) < 0.001)) A.push("qty beda tepat 10× → kemungkinan salah ketik (angka nol)");
    else if (q1! > 0 && (Math.abs(rt - 2) < 0.001 || Math.abs(rt - 0.5) < 0.001)) A.push("qty beda tepat 2× atau ½ → kemungkinan hitung dobel atau salah satuan");
    else if (Math.abs(df) <= 2) A.push("selisih kecil → kemungkinan salah ketik atau pembulatan");
    else A.push(df < 0 ? "pembanding lebih kecil → kemungkinan direvisi/dikurangi atau baru sebagian terproses" : "pembanding lebih besar → kemungkinan ditambah atau data aplikasi memakai qty lama");
  }
  if (x.fx) A.push(x.fx.auto ? `nomor salah ketik, dicocokkan otomatis ke ${x.fx.to} (item dan qty sama)` : `nomor dicocokkan manual ke ${x.fx.to}`);
  if (x.lz) A.push("nomor di pembanding kehilangan angka 0 di depan (format angka) → tetap dianggap cocok");
  if (x.conv) A.push(`qty cocok setelah satuan dikonversi ×${fmt(x.conv.f)}${x.conv.auto ? ` (pola otomatis di ${x.conv.n} dokumen)` : ""}`);
  if (x.idf) A.push(`kode item beda (aplikasi ${x.ui} vs pembanding ${x.ci}) → kemungkinan salah item atau dokumen tertukar`);
  if (x.dup > 1 && (!x.hist.length || new Set(x.hist.map((z) => z.q)).size <= 1)) A.push(`nomor diinput ${x.dup}× dengan qty sama di pembanding → cek input dobel`);
  return A.slice(0, 4);
}

/* ---- membaca file pembanding ---- */
export interface BTable { head: string[]; rows: unknown[][]; kc: number; ic: number; qc: number; dc: number; uc: number }
const K_RE = /(no\.?\s*)?(pra\s*ro|ro|po|voucher|dokumen|document|nomor|no\.?\s*doc|order|spm|do|sj)\b|^no\.?$/i, I_RE = /kode\s*(item|barang|material|sku)|item\s*code|^sku$|^material$|^item$/i;
const Q_RE = /(^|[^a-z])(qty|quantity|jumlah|jml|volume|vol|pcs|counting|count|hasil\s*(hitung|counting))([^a-z]|$)/i, D_RE = /tgl|tanggal|date|waktu|time/i, U_RE = /^(um|uom|satuan|unit)$/i;
/* cari baris judul (yang memuat judul kolom dikenal), lalu tebak kolom nomor/kode/qty/tanggal/satuan */
export function readB(aoa: unknown[][]): BTable | null {
  const s = (x: unknown) => String(x ?? "").trim();
  let hi = -1, best = 0;
  for (let i = 0; i < Math.min(aoa.length, 40); i++) { const n = aoa[i].filter((c) => { const t = s(c); return t && (K_RE.test(t) || I_RE.test(t) || Q_RE.test(t)); }).length; if (n > best) { best = n; hi = i; } }
  if (hi < 0) return null;
  const head = aoa[hi].map(s), find = (re: RegExp, not: number[] = []) => head.findIndex((h, c) => h && !not.includes(c) && re.test(h));
  const ic = find(I_RE), qc = find(Q_RE, [ic]), kc = find(K_RE, [ic, qc]), dc = find(D_RE, [ic, qc, kc]), uc = find(U_RE, [ic, qc, kc, dc]);
  return { head: head.map((h, c) => h || `Kolom ${c + 1}`), rows: aoa.slice(hi + 1).filter((r) => r.some((c) => s(c) !== "")), kc, ic, qc, dc, uc };
}
export const dateOf = (x: unknown): number | null => {
  const t = String(x ?? "").trim(); if (!t) return null; let m = t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d\d))?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime();
  m = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s+(\d{1,2}):(\d\d))?/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime();
  return null;
};
export function toB(T: BTable, c: { kc: number; ic: number; qc: number; dc: number; uc: number }): RB[] {
  const v = (r: unknown[], i: number) => (i >= 0 ? String(r[i] ?? "").trim() : "");
  return T.rows.map((r, i) => ({ key: v(r, c.kc), kode: v(r, c.ic), qty: c.qc >= 0 ? qtyN(r[c.qc]) : null, tgl: c.dc >= 0 ? dateOf(r[c.dc]) : null, row: i + 2, unit: v(r, c.uc) })).filter((x) => x.key);
}
/* nomor A yang tidak ketemu di kolom nomor, dicari di kolom lain (angka/teks sama persis di sel) */
export function findElsewhere(T: BTable, kc: number, keys: Set<string>): Map<string, { h: string; r: number }> {
  const m = new Map<string, { h: string; r: number }>();
  T.rows.forEach((r, i) => r.forEach((c, j) => { if (j === kc) return; const k = normKey(c); if (k.length >= 5 && keys.has(k) && !m.has(k)) m.set(k, { h: T.head[j] || `kolom ${j + 1}`, r: i + 2 }); }));
  return m;
}

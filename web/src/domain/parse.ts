/* Teks file ekspor → string. BOM menentukan UTF-8 / UTF-16 (Excel "Unicode Text" = UTF-16 LE). Tanpa BOM: UTF-8 ketat, bila ada byte tidak sah
   dianggap Windows-1252 (ekspor lama/Excel "CSV"), supaya karakter seperti ×, ², é tidak rusak. */
export function decodeText(buf: ArrayBuffer | Uint8Array): string {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dec = (enc: string, fatal = false) => new TextDecoder(enc, { fatal }).decode(u);
  if (u[0] === 0xff && u[1] === 0xfe) return dec("utf-16le"); if (u[0] === 0xfe && u[1] === 0xff) return dec("utf-16be"); if (u[0] === 0xef && u[1] === 0xbb && u[2] === 0xbf) return dec("utf-8");
  let nul = 0; const n = Math.min(u.length, 400); for (let i = 1; i < n; i += 2) if (u[i] === 0) nul++; if (n > 8 && nul > n / 4) return dec("utf-16le"); /* UTF-16 LE tanpa BOM */
  try { return dec("utf-8", true); } catch { return dec("windows-1252"); }
}
/* pemisah: yang paling KONSISTEN di baris-baris awal (jumlah sama di banyak baris), bukan dari baris pertama saja, karena file ekspor sering
   diawali baris judul/keterangan tanpa pemisah. Seri: tab > titik-koma > koma. */
function delimiter(t: string): string {
  const lines = t.split(/\r?\n/).filter((l) => l.trim()).slice(0, 40).map((l) => l.replace(/"[^"]*"/g, ""));
  let best = ",", top = 0;
  for (const d of ["\t", ";", ","]) {
    const cnt = lines.map((l) => l.split(d).length - 1).filter((n) => n > 0), freq = new Map<number, number>(); cnt.forEach((n) => freq.set(n, (freq.get(n) || 0) + 1));
    const score = Math.max(0, ...freq.values()); if (score > top) { top = score; best = d; }
  }
  return best;
}
/* parser CSV/TSV: field berkutip boleh memuat pemisah, tanda kutip ganda ("") dan baris baru */
export function txt(input: unknown): string[][] {
  const t = String(input).replace(/^\uFEFF/, ""); if (!t.trim()) return [];
  const d = delimiter(t);
  const rows: string[][] = []; let row: string[] = [], f = "", q = false;
  const endField = () => { row.push(f.trim()); f = ""; }, endRow = () => { endField(); if (row.some((c) => c !== "")) rows.push(row); row = []; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === "") q = true;
    else if (c === d) endField();
    else if (c === "\r" || c === "\n") { if (c === "\r" && t[i + 1] === "\n") continue; endRow(); }
    else f += c;
  }
  if (f !== "" || row.length) endRow();
  return rows;
}
/* Letak kolom Informasi Rak. Judul kolom dinormalkan (huruf kecil, spasi/underscore/NBSP → satu spasi) dan beberapa sebutan umum diterima
   (Kode Rak, Kode Barang, Nama Barang, Qty Onhand…). Nama barang tidak boleh jatuh ke kolom "Nama Gudang"/"Nama Area" dst. */
export const hnorm = (x: unknown) => String(x ?? "").toLowerCase().replace(/[\s_\u00a0]+/g, " ").trim();
export interface Cols { rak: number; ar: number; kd: number; nm: number; oh: number; st: number; ag: number; sg: number; bs: number; bm: number }
const find = (h: string[], ...res: RegExp[]) => { for (const re of res) { const i = h.findIndex((x) => re.test(x)); if (i >= 0) return i; } return -1; };
const RAK = /^(kode )?rak$|^lokasi rak$/;
export function columns(row: unknown[]): Cols {
  const h = row.map(hnorm);
  return {
    rak: find(h, RAK), ar: find(h, /^(kode )?area$/), kd: find(h, /kode item/, /^(kode|no|id) (barang|produk|sku)$/, /^item code$/, /^sku$/),
    nm: find(h, /^nama (item|barang|produk)$/, /^(item|product) (name|description)$/, /^(deskripsi|description)( item| barang)?$/, /^nama(?! (gudang|area|rak|lokasi|site|kategori|satuan|supplier|pemasok|toko|cabang))/),
    oh: find(h, /on ?hand/, /^(stok|stock|qty|jumlah)$/), st: find(h, /status/), ag: find(h, /aging/), sg: find(h, /sinyal/), bs: find(h, /booking susun/), bm: find(h, /booking muat/),
  };
}
/* baris judul: baris pertama yang punya kolom Rak DAN Kode Item + Onhand; bila tidak ada, baris pertama yang punya kolom Rak (untuk pesan galat yang tepat) */
export function locate(rows: unknown[][]): { hi: number; ix: Cols } | null {
  let first: { hi: number; ix: Cols } | null = null;
  for (let i = 0; i < rows.length; i++) { const ix = columns(rows[i]); if (ix.rak < 0) continue; if (ix.kd >= 0 && ix.oh >= 0) return { hi: i, ix }; first = first || { hi: i, ix }; }
  return first;
}
/* Excel banyak sheet: pakai sheet pertama yang berisi tabel Informasi Rak lengkap (bukan selalu sheet pertama); bila tak ada, sheet pertama. */
export function pickSheet(names: string[], get: (n: string) => unknown[][]): unknown[][] {
  let first: unknown[][] | null = null;
  for (const n of names) { const r = get(n); const L = locate(r); if (L && L.ix.kd >= 0 && L.ix.oh >= 0) return r; if (!first) first = r; }
  return first || [];
}
/* Onhand teks (CSV/tempel): titik/koma + tepat 3 digit = pemisah ribuan, selain itu desimal. Angka Excel dipakai apa adanya. */
export function qtyNum(v: unknown): number {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  let s = String(v ?? "").replace(/[^\d.,-]/g, ""); if (!s) return 0;
  if (/^-?[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
  else if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return Number(s) || 0;
}

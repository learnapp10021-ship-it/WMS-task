/* parser CSV/TSV: field berkutip boleh memuat pemisah, tanda kutip ganda ("") dan baris baru */
export function txt(input: unknown): string[][] {
  const t = String(input).replace(/^\uFEFF/, ""); const first = t.split(/\r?\n/).find((l) => l.trim()); if (!first) return [];
  const h = first.replace(/"[^"]*"/g, ""), d = h.includes("\t") ? "\t" : h.includes(";") ? ";" : ",";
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
/* Onhand teks (CSV/tempel): titik/koma + tepat 3 digit = pemisah ribuan, selain itu desimal. Angka Excel dipakai apa adanya. */
export function qtyNum(v: unknown): number {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  let s = String(v ?? "").replace(/[^\d.,-]/g, ""); if (!s) return 0;
  if (/^-?[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
  else if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return Number(s) || 0;
}

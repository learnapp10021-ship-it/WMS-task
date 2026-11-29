/* Tiga berkas adjustment. Format kolom adalah kontrak dengan WMS: jangan diubah.
   Qty selalu berupa penambah/pengurang stok WMS. Koreksi Item: file NOL = minus stok sistem (stok 0 tidak perlu baris),
   file AKTUAL = jumlah yang diinput. */
import { conf, doneList } from "./derive.ts";

export const HEAD = ["Tanggal","Site","Location","Rak","Kode Item","Keterangan","Qty","Kode Kategori"];
export const NM = { st: "adjust_stock", n0: "adjust_item_1_NOL", n1: "adjust_item_2_AKTUAL" } as const;
export type AdjFile = keyof typeof NM;
export const adjRak = (c: string) => c.replace(/-([A-Za-z])$/, "$1");
export type Cell = string | number;
export function build() {
  const C = conf().adj, t = new Date(), ser = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + 25569;
  const k = (s: string) => (/^\d+$/.test(s) ? +s : s), row = (c: string, s: string, ket: string, q: number): Cell[] => [ser, +C.site || C.site, C.loc, adjRak(c), k(s), ket, q, +C.kat || C.kat];
  const st: Cell[][] = [], n0: Cell[][] = [], n1: Cell[][] = []; let cs = 0, ci = 0;
  doneList().forEach(([c, d]) => {
    if (d.type === "stock") { cs++; d.rows.forEach((x) => { if (x.act !== x.sys) st.push(row(c, x.sku, C.ketS, x.act - x.sys)); }); }
    else { ci++; d.rows.forEach((x) => { const sys = +x.sys || 0; if (!x.x && sys) n0.push(row(c, x.sku, C.ketN, -sys)); if (x.act > 0) n1.push(row(c, x.sku, C.ketA, x.act)); }); }
  });
  return { st, n0, n1, cs, ci };
}

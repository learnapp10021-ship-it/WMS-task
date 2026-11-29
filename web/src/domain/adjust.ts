/* Tiga berkas adjustment untuk logika 2 tahap. Format kolom adalah kontrak dengan WMS: jangan diubah. */
import { conf, doneList } from "./derive.ts";

export const HEAD = ["Tanggal","Site","Location","Rak","Kode Item","Keterangan","Qty","Kode Kategori"];
export const NM = { st: "adjust_stock", n0: "adjust_item_1_NOL", n1: "adjust_item_2_AKTUAL" } as const;
export type AdjFile = keyof typeof NM;
export const adjRak = (c: string) => c.replace(/-([A-Za-z])$/, "$1");
export type Cell = string | number;
/* LOGIKA 2 TAHAP (lihat docs/ADJUSTMENT_LOGIC.md). Pemetaan ke 3 berkas WMS:
   Tahap 1  : adjust_item_1_NOL     = item WMS yang SALAH (ada di sistem, tidak ada fisiknya) dikeluarkan seluruh qty-nya.
   Tahap 2  : adjust_item_2_AKTUAL  = item aktual yang tidak ada di WMS, diinput sesuai qty aktual.
              adjust_stock          = item sudah benar tapi qty beda, disesuaikan sebesar (aktual − sistem).
   Item yang sudah sesuai (item dan qty sama) tidak masuk berkas mana pun. Tahap 1 dilewati bila tidak ada item WMS yang salah. */
export interface AdjRow { sku: string; sys: number; act: number; x?: unknown }
export interface AdjEntry { type: "stock" | "item"; rows: AdjRow[] }
export function buildFrom(list: [string, AdjEntry][], C: ReturnType<typeof conf>["adj"], t = new Date()) {
  const ser = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + 25569;
  const k = (s: string) => (/^\d+$/.test(s) ? +s : s), row = (c: string, s: string, ket: string, q: number): Cell[] => [ser, +C.site || C.site, C.loc, adjRak(c), k(s), ket, q, +C.kat || C.kat];
  const st: Cell[][] = [], n0: Cell[][] = [], n1: Cell[][] = []; let cs = 0, ci = 0;
  list.forEach(([c, d]) => {
    if (d.type === "stock") { cs++; d.rows.forEach((x) => { if (x.act !== x.sys) st.push(row(c, x.sku, C.ketS, x.act - x.sys)); }); }
    else {
      ci++;
      d.rows.forEach((x) => {
        if (x.x) { if (x.act > 0) n1.push(row(c, x.sku, C.ketA, x.act)); } /* Tahap 2: item aktual yang tidak ada di WMS → item yang benar */
        else if (x.sys > 0 && x.act === 0) n0.push(row(c, x.sku, C.ketN, 0)); /* Tahap 1: item WMS salah → keluarkan seluruh qty */
        else if (x.act !== x.sys) st.push(row(c, x.sku, C.ketS, x.act - x.sys)); /* Tahap 2: item benar, qty beda → sesuaikan selisih */
      });
    }
  });
  return { st, n0, n1, cs, ci };
}
export const build = () => buildFrom(doneList().map(([c, d]) => [c, d] as [string, AdjEntry]), conf().adj);

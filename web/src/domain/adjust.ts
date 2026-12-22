/* Dua berkas adjustment untuk logika 2 tahap. Format kolom adalah kontrak dengan WMS: jangan diubah.
   Qty SELALU penambah/pengurang stok WMS (delta): file NOL = minus stok sistem; file Stock = aktual − sistem, atau + qty aktual untuk item baru. */
import { conf, dlOf, role, scope } from "./derive.ts";
import { r6 } from "../lib/util.ts";

export const HEAD = ["Tanggal","Site","Location","Rak","Kode Item","Keterangan","Qty","Kode Kategori"];
export const NM = { n0: "adjust_item_1_NOL", st: "adjust_stock" } as const;
export type AdjFile = keyof typeof NM;
export const adjRak = (c: string) => c.replace(/-([A-Za-z])$/, "$1");
export type Cell = string | number;
/* LOGIKA 2 TAHAP (lihat docs/ADJUSTMENT_LOGIC.md). Hanya 2 berkas WMS:
   Tahap 1  : adjust_item_1_NOL = item WMS yang SALAH (ada di sistem, tidak ada fisiknya) dikeluarkan seluruh qty-nya (Qty = −stok sistem).
   Tahap 2  : adjust_stock      = satu berkas penyesuaian stok (− / +) berdasarkan fisik:
                - item benar, qty beda        → (aktual − sistem), Keterangan ketS
                - item aktual tidak ada di WMS → + qty aktual,     Keterangan ketA
   Item yang sudah sesuai (item dan qty sama) tidak masuk berkas mana pun. Tahap 1 dilewati bila tidak ada item WMS yang salah. */
export interface AdjRow { sku: string; sys: number; act: number; x?: unknown }
export interface AdjEntry { type: "stock" | "item"; rows: AdjRow[] }
export function buildFrom(list: [string, AdjEntry][], C: ReturnType<typeof conf>["adj"], t = new Date()) {
  const ser = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + 25569;
  const k = (s: string) => (/^\d+$/.test(s) ? +s : s), row = (c: string, s: string, ket: string, q: number): Cell[] => [ser, +C.site || C.site, C.loc, adjRak(c), k(s), ket, q, +C.kat || C.kat];
  const st: Cell[][] = [], n0: Cell[][] = []; let cs = 0, ci = 0;
  list.forEach(([c, d]) => {
    if (d.type === "stock") { cs++; d.rows.forEach((x) => { if (x.act !== x.sys) st.push(row(c, x.sku, C.ketS, r6(x.act - x.sys))); }); }
    else {
      ci++;
      d.rows.forEach((x) => {
        if (x.x) { if (x.act > 0) st.push(row(c, x.sku, C.ketA, x.act)); } /* Tahap 2: item aktual yang tidak ada di WMS → + qty aktual */
        else if (x.sys > 0 && x.act === 0) n0.push(row(c, x.sku, C.ketN, -x.sys)); /* Tahap 1: item WMS salah → keluarkan seluruh qty (minus stok sistem) */
        else if (x.act !== x.sys) st.push(row(c, x.sku, C.ketS, r6(x.act - x.sys))); /* Tahap 2: item benar, qty beda → sesuaikan selisih */
      });
    }
  });
  return { st, n0, cs, ci };
}
/* hanya rak pada cakupan yang dipilih di halaman Hasil (semua, belum disimpan, atau satu simpanan) */
export function build() {
  const sel = scope().sel.map(([c, d]) => [c, d] as [string, AdjEntry & { id: string }]), all = buildFrom(sel, conf().adj);
  if (role() !== "admin") return all;
  /* Admin: hasil yang filenya sudah diunduh/disalin tidak ikut lagi; file kosong = sudah diunduh semua */
  const f = (k: AdjFile) => buildFrom(sel.filter(([, e]) => !dlOf(k, e.id)), conf().adj)[k];
  return { ...all, n0: f("n0"), st: f("st") };
}

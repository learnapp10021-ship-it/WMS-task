/* KPI akurasi per area dari hasil SO. Murni (tanpa state) supaya mudah diuji.
   - Kesesuaian Item: per baris item, item sesuai bila keberadaannya di rak cocok dengan sistem
     (item sistem ditemukan, dan tidak ada item asing di rak). Selisih jumlah TIDAK dihitung di sini.
   - Stock per Bin: per rak (bin), akurat bila semua jumlah fisik sama persis dengan sistem dan tidak ada item asing. */
import type { DoneMap, Entry, Row } from "../lib/types.ts";
import { nat } from "../lib/util.ts";

export const KPI_TARGET = 98, KPI_WARN = 95; /* >= target: hijau, >= waspada: kuning, selain itu merah */
const q = (n: unknown) => +(n as number) || 0;
export const itemOk = (r: Row) => !r.x && (q(r.sys) > 0) === (q(r.act) > 0);
export const binOk = (e: Entry) => !e.rows.some((r) => r.x || q(r.act) !== q(r.sys));
/* dibulatkan ke bawah satu desimal agar angka tidak pernah terlihat lebih bagus dari kenyataan */
export const pct = (a: number, b: number): number | null => (b > 0 ? Math.floor((a * 1000) / b) / 10 : null);
export type Tone = "ok" | "wa" | "er" | "none";
export const tone = (p: number | null): Tone => (p == null ? "none" : p >= KPI_TARGET ? "ok" : p >= KPI_WARN ? "wa" : "er");
export interface Kpi { racks: number; done: number; bins: number; binOk: number; lines: number; lineOk: number; diff: string[] }
export const kpiZero = (): Kpi => ({ racks: 0, done: 0, bins: 0, binOk: 0, lines: 0, lineOk: 0, diff: [] });
/* racks: kode rak milik satu area; done: rak selesai pada siklus berjalan */
export function areaKpi(racks: string[], done: DoneMap): Kpi {
  const k = kpiZero(); k.racks = racks.length;
  for (const c of racks) {
    const g = done[c]; if (!g) continue; k.done++; k.bins++;
    if (binOk(g.e)) k.binOk++; else k.diff.push(c);
    for (const r of g.e.rows) { k.lines++; if (itemOk(r)) k.lineOk++; }
  }
  k.diff.sort(nat); return k;
}
export function sumKpi(list: Kpi[]): Kpi {
  return list.reduce((a, k) => ({ racks: a.racks + k.racks, done: a.done + k.done, bins: a.bins + k.bins, binOk: a.binOk + k.binOk, lines: a.lines + k.lines, lineOk: a.lineOk + k.lineOk, diff: [...a.diff, ...k.diff] }), kpiZero());
}

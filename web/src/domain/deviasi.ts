/* Deviasi stock: selisih jumlah fisik terhadap stok sistem dari hasil SO. Murni (tanpa state) supaya mudah diuji. Lihat docs/DEVIASI.md.
   Per baris: d = aktual - sistem. Kurang = sistem lebih besar (d < 0), Lebih = aktual lebih besar (d > 0). Deviasi = jumlah |d|.
   Deviasi % = deviasi / total stok sistem pada rak yang sudah dicek (dibulatkan ke ATAS satu desimal, supaya tidak terlihat lebih bagus dari kenyataan). */
import type { Entry } from "../lib/types.ts";
import { nat, r6, ymd } from "../lib/util.ts";

export const DEV_OK = 2, DEV_WARN = 5; /* % deviasi: <= 2 hijau, <= 5 kuning, selain itu merah (setara target akurasi 98% / 95%) */
export type DevTone = "ok" | "wa" | "er" | "none";
export const devPct = (dev: number, sys: number): number | null => (sys > 0 ? Math.ceil((dev * 1000) / sys) / 10 : null);
export const devTone = (p: number | null): DevTone => (p == null ? "none" : p <= DEV_OK ? "ok" : p <= DEV_WARN ? "wa" : "er");
const n = (v: unknown) => +(v as number) || 0;

export interface DevIn { rack: string; area: string; e: Entry }
export interface DevLine { rack: string; area: string; pic: string; t: string; sku: string; name: string; sys: number; act: number; d: number; x: boolean }
export interface DevSum { racks: number; rackDif: number; lines: number; lineDif: number; sys: number; kurang: number; lebih: number; net: number; dev: number; asing: number; pct: number | null }
export interface DevItem { sku: string; name: string; kurang: number; lebih: number; net: number; dev: number; racks: number }
export interface DevRack { rack: string; area: string; pic: string; dev: number; kurang: number; lebih: number; lines: number }
const zero = (): DevSum => ({ racks: 0, rackDif: 0, lines: 0, lineDif: 0, sys: 0, kurang: 0, lebih: 0, net: 0, dev: 0, asing: 0, pct: null });

export function deviasi(list: DevIn[]) {
  const all = zero(), area = new Map<string, DevSum>(), day = new Map<string, DevSum>(), item = new Map<string, DevItem & { rs: Set<string> }>(), rack: DevRack[] = [], lines: DevLine[] = [];
  const add = (s: DevSum, l: DevLine | null, rk: boolean) => { if (rk) s.racks++; if (!l) return; s.lines++; s.sys += l.sys; if (l.d) { s.lineDif++; if (l.d < 0) s.kurang += -l.d; else s.lebih += l.d; s.dev += Math.abs(l.d); s.net += l.d; } if (l.x) s.asing++; };
  for (const { rack: c, area: a, e } of list) {
    const A = area.get(a) || (area.set(a, zero()), area.get(a)!), D = day.get(ymd(e.t)) || (day.set(ymd(e.t), zero()), day.get(ymd(e.t))!);
    let dev = 0, kurang = 0, lebih = 0, nl = 0; add(all, null, true); add(A, null, true); add(D, null, true);
    for (const r of e.rows) {
      const sys = n(r.sys), act = n(r.act), d = r6(act - sys), l: DevLine = { rack: c, area: a, pic: e.pic, t: e.t, sku: r.sku, name: r.name, sys, act, d, x: !!r.x };
      add(all, l, false); add(A, l, false); add(D, l, false);
      if (d) {
        nl++; dev += Math.abs(d); if (d < 0) kurang += -d; else lebih += d; lines.push(l);
        const it = item.get(r.sku) || { sku: r.sku, name: r.name, kurang: 0, lebih: 0, net: 0, dev: 0, racks: 0, rs: new Set<string>() };
        if (d < 0) it.kurang += -d; else it.lebih += d; it.net += d; it.dev += Math.abs(d); it.rs.add(c); item.set(r.sku, it);
      }
    }
    if (dev > 0 || e.rows.some((r) => r.x)) { all.rackDif++; A.rackDif++; D.rackDif++; rack.push({ rack: c, area: a, pic: e.pic, dev: r6(dev), kurang: r6(kurang), lebih: r6(lebih), lines: nl }); }
  }
  const fin = (s: DevSum): DevSum => ({ ...s, sys: r6(s.sys), kurang: r6(s.kurang), lebih: r6(s.lebih), net: r6(s.net), dev: r6(s.dev), pct: devPct(r6(s.dev), r6(s.sys)) });
  const items: DevItem[] = [...item.values()].map(({ rs, ...i }) => ({ ...i, kurang: r6(i.kurang), lebih: r6(i.lebih), net: r6(i.net), dev: r6(i.dev), racks: rs.size })).sort((a, b) => b.dev - a.dev || nat(a.sku, b.sku));
  return {
    all: fin(all), items, lines,
    racks: rack.sort((a, b) => b.dev - a.dev || nat(a.rack, b.rack)),
    areas: [...area.entries()].map(([k, v]) => [k, fin(v)] as [string, DevSum]).sort((a, b) => b[1].dev - a[1].dev || nat(a[0], b[0])),
    days: [...day.entries()].map(([k, v]) => [k, fin(v)] as [string, DevSum]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  };
}

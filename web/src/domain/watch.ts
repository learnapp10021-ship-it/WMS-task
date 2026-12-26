/* Pantauan area (docs/PANTAUAN.md). Murni: tanpa DOM/state, supaya mudah diuji.
   Pantauan = SO ulang satu area dengan deadline sendiri (bawaan 7 hari). Kemajuan = rak area itu yang SELESAI SO sejak tanggal mulai pantauan. */
import type { DoneMap, Watch } from "../lib/types.ts";
import { addDays, dayStart, ymd } from "../lib/util.ts";
import { areaKpi, type Kpi } from "./kpi.ts";

/* awal hari mulai, dan akhir hari deadline (23:59:59.999 waktu setempat) */
export const startMs = (w: Pick<Watch, "start">) => new Date(w.start + "T00:00:00").getTime();
export const dueMs = (w: Pick<Watch, "due">) => new Date(w.due + "T23:59:59.999").getTime();
/* tanggal deadline = mulai + n hari (ymd) */
export const plusDays = (d: string, n: number) => ymd(addDays(new Date(d + "T00:00:00"), n));
export const todayYmd = (now = Date.now()) => ymd(dayStart(now));

/* soon belum mulai · ns belum ada yang selesai · ip berjalan · ok semua rak selesai · od lewat deadline (belum selesai) · stop dihentikan · none area tanpa rak */
export type WSt = "soon" | "ns" | "ip" | "ok" | "od" | "stop" | "none";
export interface WEval { w: Watch; T: number; A: number; pct: number; left: number; st: WSt; start: number; due: number; ms: number; kpi: Kpi }
/* codes = kode rak aktif milik area; done = rak selesai SO sejak awal pantauan (doneIn(startMs, Infinity)) */
export function evalWatch(w: Watch, codes: string[], done: DoneMap, now: number): WEval {
  const kpi = areaKpi(codes, done), T = codes.length, A = kpi.done, start = startMs(w), due = dueMs(w), left = Math.max(0, T - A);
  const st: WSt = !w.active ? "stop" : !T ? "none" : A >= T ? "ok" : now > due ? "od" : now < start ? "soon" : A ? "ip" : "ns";
  return { w, T, A, pct: T ? Math.floor((A * 100) / T) : 0, left, st, start, due, ms: due - now, kpi };
}
/* urutan tampil: lewat deadline, lalu yang paling dekat deadline; selesai/dihentikan di bawah */
const RANK: Record<WSt, number> = { od: 0, ns: 1, ip: 1, soon: 2, none: 3, ok: 4, stop: 5 };
export const byUrgency = (a: WEval, b: WEval) => RANK[a.st] - RANK[b.st] || a.due - b.due || a.w.area.localeCompare(b.w.area);

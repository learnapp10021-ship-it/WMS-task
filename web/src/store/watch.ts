/* Pantauan area: simpan / perpanjang / hentikan / pengaturan. Semua lewat commit() (hanya Admin, sinkron ke semua perangkat, tercatat di Riwayat). */
import { dateVal, fdy, rid } from "../lib/util.ts";
import { conf, me } from "../domain/derive.ts";
import { plusDays, todayYmd } from "../domain/watch.ts";
import { S, repaint } from "./state.ts";
import { ask, notify } from "./ui.ts";
import { commit } from "./commit.ts";
import { closeSheet } from "./rack.ts";

export const editWatch = (id: string) => { S.sheet = { kind: "watch", id }; repaint(); };
export interface WatchForm { area: string; start: string; due: string; note: string }
const salah = (m: string) => notify("er", "Belum bisa disimpan", { detail: m, key: "form" });
const tgl = (d: string) => fdy(dateVal(d)), DT = /^\d{4}-\d\d-\d\d$/;

export async function saveWatch(id: string, f: WatchForm) {
  const area = f.area.trim().toUpperCase(), note = f.note.trim().slice(0, 120), c0 = conf();
  const err = !c0.areas.some((a) => a.active && a.code === area) ? "Pilih area yang aktif." : !DT.test(f.start) || !DT.test(f.due) ? "Tanggal mulai dan deadline wajib diisi." : f.due < f.start ? "Deadline tidak boleh sebelum tanggal mulai." :
    !id && c0.watch.some((w) => w.active && w.area === area) ? `Area ${area} sudah dalam pantauan. Ubah pantauan yang ada.` : "";
  if (err) { salah(err); return; }
  const ok = await commit("Pantauan", (c) => {
    const w = id ? c.watch.find((x) => x.id === id) : undefined;
    if (id && !w) throw new Error("Pantauan tidak ditemukan (sudah diubah di perangkat lain). Tutup lalu buka lagi.");
    if (!w) {
      if (c.watch.some((x) => x.active && x.area === area)) throw new Error(`Area ${area} baru saja dipantau dari perangkat lain.`);
      c.watch.push({ id: rid(), area, start: f.start, due: f.due, note, active: true, closed: "", by: me()!.name }); c.watch = c.watch.slice(-200);
      return `Mulai pantau area ${area}: ${tgl(f.start)} – deadline ${tgl(f.due)}${note ? " · " + note : ""}`;
    }
    const log: string[] = [];
    if (w.start !== f.start) log.push(`mulai ${tgl(w.start)} → ${tgl(f.start)}`); if (w.due !== f.due) log.push(`deadline ${tgl(w.due)} → ${tgl(f.due)}`); if (w.note !== note) log.push(`catatan diubah`);
    Object.assign(w, { start: f.start, due: f.due, note });
    return log.length ? `Ubah pantauan area ${w.area}: ${log.join("; ")}` : "";
  });
  if (ok) closeSheet();
}
export async function stopWatch(id: string) {
  const w = conf().watch.find((x) => x.id === id); if (!w) return;
  if (!(await ask(`Hentikan pantauan area ${w.area}? Riwayat SO tidak terhapus.`, { ok: "Hentikan", danger: true }))) return;
  const ok = await commit("Pantauan", (c) => { const x = c.watch.find((y) => y.id === id); if (!x || !x.active) return ""; x.active = false; x.closed = new Date().toISOString(); return `Hentikan pantauan area ${x.area}`; });
  if (ok) closeSheet();
}
export async function saveWatchCfg(v: { days: string; warn: string }) {
  const days = Math.floor(+v.days), warn = Math.floor(+v.warn);
  if (!(days >= 1 && days <= 60)) { salah("Durasi bawaan 1–60 hari."); return; } if (!(warn >= 0 && warn <= 14)) { salah("Peringatan 0–14 hari sebelum deadline (0 = tanpa peringatan)."); return; }
  await commit("Pantauan", (c) => { const log: string[] = []; if (c.watchDays !== days) log.push(`durasi bawaan ${c.watchDays} → ${days} hari`); if (c.watchWarn !== warn) log.push(`peringatan ${c.watchWarn} → ${warn} hari sebelum deadline`); c.watchDays = days; c.watchWarn = warn; return log.length ? "Pengaturan pantauan: " + log.join("; ") : ""; });
}
export const defaultDue = () => plusDays(todayYmd(), conf().watchDays);

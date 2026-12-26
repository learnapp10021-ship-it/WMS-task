/* Tutup bulan per area (Admin). Hanya menambah entri log "tutup"; hasil SO tidak diubah. Aturan: docs/TUTUP_BULAN.md */
import { areaBulan, bulanKata, cycle, namaPeriode, primary, role } from "../domain/derive.ts";
import { fdt } from "../lib/util.ts";
import { repaint } from "./state.ts";
import { ask, notify } from "./ui.ts";
import { addLog } from "./rack.ts";

export const depan = () => { const p = cycle(); return namaPeriode(p.end); };
export async function tutupBulan(code: string) {
  if (role() !== "admin") return;
  const k = bulanKata(), p = cycle(), r = areaBulan().find((x) => x.code === code); if (!r) return;
  if (primary().freq === "sekali") { notify("wa", "Tidak bisa ditutup", { detail: "Deadline sekali tidak punya bulan berikutnya.", key: "bulan" }); return; }
  if (r.closed) { notify("in", `Area ${code} sudah ditutup`, { detail: `Sudah lanjut ke ${depan()}.`, key: "bulan" }); return; }
  if (!r.siap) { notify("wa", `Area ${code} belum 100%`, { detail: `${r.a} dari ${r.n} rak selesai. Tutup ${k} hanya bila semua rak area ini sudah di-SO.`, key: "bulan" }); return; }
  const ok = await ask(`Tutup ${k} ${namaPeriode(p.start)} untuk area ${code}?\nHasil ${r.a} rak (${r.dif} selisih) disimpan sebagai arsip. Area ${code} langsung lanjut ke ${depan()} dari 0 rak, walau ${k} berjalan belum berakhir.\nHasil yang belum di-adjust tetap ada di halaman Hasil.`, { ok: "Tutup & lanjut" });
  if (!ok) return;
  /* data bisa berubah selama dialog terbuka (PIC lain / perangkat lain) */
  const nu = areaBulan().find((x) => x.code === code), pn = cycle();
  if (!nu || nu.closed || !nu.siap || pn.start !== p.start) { notify("wa", "Data berubah, tidak jadi ditutup", { detail: "Periksa lagi progres area ini, lalu coba lagi.", key: "bulan" }); return; }
  addLog({ a: "tutup", rack: "", area: code, rows: [], cycle: p.start, snap: { n: nu.n, a: nu.a, dif: nu.dif } }); repaint();
  notify("ok", `Area ${code} ditutup`, { detail: `${nu.a} rak diarsipkan · lanjut ${depan()}`, key: "bulan" });
}
/* batalkan penutupan, hanya bila area itu belum dikerjakan di periode berikutnya (kalau sudah, hasilnya akan tercampur) */
export async function bukaBulan(code: string) {
  if (role() !== "admin") return;
  const r = areaBulan().find((x) => x.code === code); if (!r?.closed) return;
  if (r.next) { notify("wa", "Tidak bisa dibatalkan", { detail: `Area ${code} sudah mengerjakan ${r.next} rak untuk ${depan()}.`, key: "bulan" }); return; }
  if (!(await ask(`Batalkan penutupan area ${code}?\nArea kembali ke ${namaPeriode(cycle().start)} seperti sebelum ditutup (ditutup ${fdt(r.closed.t)}).`, { ok: "Batalkan penutupan", danger: true }))) return;
  const nu = areaBulan().find((x) => x.code === code); if (!nu?.closed || nu.next) return;
  addLog({ a: "tutup", rack: "", area: code, rows: [], cycle: nu.closed.cycle, buka: true }); repaint();
  notify("in", `Penutupan area ${code} dibatalkan`, { key: "bulan" });
}

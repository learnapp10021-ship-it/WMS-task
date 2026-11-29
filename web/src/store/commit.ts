/* Satu-satunya jalur untuk mengubah konfigurasi: cek peran, ambil terbaru, tulis, catat histori */
import type { Area, Conf, Hist } from "../lib/types.ts";
import { clone } from "../lib/util.ts";
import { normalize } from "../domain/config.ts";
import { conf, me, role } from "../domain/derive.ts";
import { D, R, emit, save } from "./state.ts";
import { info, toast } from "./ui.ts";

let chain: Promise<unknown> = Promise.resolve();
/* mutate(konfigTerbaru) mengubah salinan dan mengembalikan teks histori; throw = dibatalkan */
export function commit(sec: string, mutate: (c: Conf) => string): Promise<boolean> {
  const run = async () => {
    if (role() !== "admin") { toast("Hanya Admin yang bisa mengubah pengaturan"); return false; }
    const by = me()!.name;
    try {
      let base = conf();
      if (R.db) { const snap = await R.db.doc("so_cfg/main").get(); if (snap.exists) base = normalize(clone(snap.data())); }
      const next = clone(base); next.sched.forEach((s) => { if (!s.since) s.since = D.installed; });
      const text = mutate(next); if (!text) { toast("Tidak ada perubahan"); return true; }
      if (!next.people.some((p) => p.active && p.role === "admin")) throw new Error("Harus ada minimal satu Admin aktif.");
      /* area milik orang nonaktif / bukan PIC dilepas dan dicatat */
      next.areas.forEach((a) => { const p = next.people.find((x) => x.id === a.pic); if (a.pic && (!p || !p.active || p.role !== "pic")) moveArea(a, ""); });
      next.rev = base.rev + 1;
      const h: Hist = { t: new Date().toISOString(), by, sec, text };
      if (R.db) { await R.db.doc("so_cfg/main").set(next); R.cfgRemote = true; try { await R.db.collection("so_hist").add(h); } catch { D.hist.unshift(h); toast("Tersimpan, tetapi histori belum terkirim"); } }
      else { D.hist.unshift(h); if (D.hist.length > 500) D.hist.length = 500; }
      D.conf = next; emit(); save(true); toast("Perubahan tersimpan"); return true;
    } catch (e: any) { await info(e && e.code ? (e.code === "invalid_argument" ? "Perubahan ditolak. Akun ini harus pemilik atau Editor aplikasi." : "Gagal menyimpan. Periksa koneksi lalu coba lagi.") : e.message); return false; }
  };
  const r = chain.then(run, run); chain = r; return r;
}
export function moveArea(a: Area, to: string) { if (a.pic === to) return false; a.moves.push({ t: Date.now(), from: a.pic, to }); a.moves = a.moves.slice(-100); a.pic = to; return true; }
export const nm = (c: Conf, id: string) => c.people.find((p) => p.id === id)?.name || "tanpa PIC";

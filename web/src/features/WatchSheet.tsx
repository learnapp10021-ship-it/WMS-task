import { useState } from "react";
import { conf, owner } from "../domain/derive.ts";
import { plusDays, todayYmd } from "../domain/watch.ts";
import { saveWatch, stopWatch } from "../store/watch.ts";
import { Btn, Chip, Options } from "../components/ui.tsx";
import { SheetHead } from "../components/Shell.tsx";

/* Panel Admin: tambah / ubah pantauan satu area. Deadline bawaan = mulai + durasi bawaan (Pengaturan pantauan, 7 hari). */
export function WatchSheet({ id }: { id: string }) {
  const c = conf(), w = c.watch.find((x) => x.id === id), edit = !!w;
  const free = c.areas.filter((a) => a.active && (edit ? a.code === w!.area : !c.watch.some((x) => x.active && x.area === a.code)));
  const [f, setF] = useState(() => ({ area: w?.area || free[0]?.code || "", start: w?.start || todayYmd(), due: w?.due || plusDays(todayYmd(), c.watchDays), note: w?.note || "" }));
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  return (
    <>
      <SheetHead title={edit ? `Ubah pantauan ${w!.area}` : "Tambah area pantauan"} sub={f.area && owner(f.area) ? `PIC: ${owner(f.area)!.name}` : undefined} />
      <div className="sb">
        {!free.length && <div className="mut">Semua area aktif sudah dalam pantauan.</div>}
        <label htmlFor="wa">Area</label>
        <select id="wa" value={f.area} disabled={edit} onChange={(e) => set({ area: e.target.value })}><Options list={free.map((a): [string, string] => [a.code, `Area ${a.code}`])} /></select>
        <label htmlFor="ws">Mulai dipantau</label><input type="date" id="ws" value={f.start} onChange={(e) => set({ start: e.target.value })} />
        <label htmlFor="wd">Deadline (sampai akhir hari)</label><input type="date" id="wd" value={f.due} min={f.start} onChange={(e) => set({ due: e.target.value })} />
        <div className="chips mt-2" role="group" aria-label="Deadline cepat">
          {[7, 14, 30].map((n) => <Chip key={String(n)} on={f.due === plusDays(f.start, n)} onClick={() => set({ due: plusDays(f.start, n) })}>{n} hari</Chip>)}
          {edit && <Chip on={false} onClick={() => set({ due: plusDays(w!.due > todayYmd() ? w!.due : todayYmd(), 7) })}>Perpanjang +7 hari</Chip>}
        </div>
        <label htmlFor="wn">Catatan (opsional)</label><input type="text" id="wn" maxLength={120} placeholder="Mis. selisih besar, hitung ulang" value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
      <div className="sf">
        <Btn data-act="saveWatch" disabled={!f.area} onClick={() => saveWatch(id, f)}>Simpan</Btn>
        {edit && w!.active && <Btn cls="dg order-first flex-none!" data-act="stopWatch" onClick={() => stopWatch(id)}>Hentikan</Btn>}
      </div>
    </>
  );
}

import { useState } from "react";
import { conf, owner, role, watchRows } from "../domain/derive.ts";
import { pct, tone } from "../domain/kpi.ts";
import type { WEval } from "../domain/watch.ts";
import { dateVal, dur, fdt, fdy } from "../lib/util.ts";
import { editWatch, saveWatchCfg } from "../store/watch.ts";
import { Bar, Btn, Card, Empty, Note, Stats } from "../components/ui.tsx";

const T = { ok: "text-ok", wa: "text-wa", er: "text-er", none: "text-mut" } as const;
const fmt = (p: number | null) => (p == null ? "–" : `${p.toFixed(1).replace(/\.0$/, "")}%`);

/* Pantauan area: area yang diperiksa ulang dengan deadline sendiri (bawaan 7 hari). Admin mengatur; Supervisor dan PIC melihat. */
export function Pantauan() {
  const adm = role() === "admin", rows = watchRows(), aktif = rows.filter((e) => e.st !== "stop"), arsip = rows.filter((e) => e.st === "stop").slice(0, 8), warn = conf().watchWarn * 864e5;
  const dekat = (e: WEval) => (e.st === "ns" || e.st === "ip") && warn > 0 && e.ms <= warn;
  const lbl = (e: WEval): [string, string] => e.st === "od" ? ["Lewat deadline", "od"] : e.st === "ok" ? ["Selesai", "ok"] : e.st === "stop" ? ["Dihentikan", ""] : e.st === "none" ? ["Tanpa rak", ""] : e.st === "soon" ? ["Belum mulai", ""] : dekat(e) ? ["Mendekati deadline", "w"] : e.st === "ip" ? ["Berjalan", "ip"] : ["Belum ada rak selesai", ""];
  const add = <Btn icon="plus" cls="sm" data-act="watch-new" onClick={() => editWatch("")}>Tambah</Btn>;
  return (
    <>
      <Card title="Pantauan area" desc="Area yang diperiksa ulang dengan deadline sendiri. Kemajuan dihitung dari rak yang selesai SO sejak tanggal mulai pantauan." actions={adm ? add : undefined} id="watch-head">
        <Stats items={[[aktif.filter((e) => e.st !== "ok").length, "Dipantau"], [aktif.filter((e) => e.st === "od").length, "Lewat deadline"], [aktif.filter((e) => e.st === "ok").length, "Selesai"]]} />
      </Card>
      {!aktif.length && <Empty icon="eye" title="Belum ada area dalam pantauan" action={adm ? <Btn icon="plus" data-act="watch-new2" onClick={() => editWatch("")}>Tambah area pantauan</Btn> : undefined}>{adm ? "Pilih area yang perlu dihitung ulang, lalu beri deadline (bawaan 7 hari)." : "Admin akan menambahkan area yang perlu dipantau."}</Empty>}
      <div className="cols" id="watch-list">{aktif.map((e) => {
        const pic = owner(e.w.area), [l, cls] = lbl(e), wk = e.kpi.done ? e.kpi : null, ip = pct(e.kpi.lineOk, e.kpi.lines), bp = pct(e.kpi.binOk, e.kpi.bins);
        return (
          <section className="cd" key={e.w.id} data-watch={e.w.area}>
            <div className="r"><b>Area {e.w.area}</b><span className={`tg ${cls}`}>{l}</span></div>
            <div className="mut">{pic ? `PIC ${pic.name}` : "Tanpa PIC"}{e.w.note ? ` · ${e.w.note}` : ""}</div>
            <Bar a={e.A} b={e.T} />
            <div className="r"><span>{e.T ? `${e.A} dari ${e.T} rak selesai SO` : "Area ini belum punya rak"}</span><b className="tabular-nums">{e.pct}%</b></div>
            <div className={`mt ${e.st === "od" ? "text-er font-semibold" : dekat(e) ? "text-wa font-semibold" : "mut"}`}>
              Mulai {fdy(e.start)} · Deadline {fdy(e.due)} · {e.st === "ok" || e.st === "stop" ? (e.w.closed ? `ditutup ${fdt(Date.parse(e.w.closed))}` : "") : e.ms > 0 ? `sisa ${dur(e.ms)}` : `lewat ${dur(e.ms)}`}
            </div>
            {wk && <div className="mut mt">Kesesuaian Item <b className={T[tone(ip)]}>{fmt(ip)}</b> · Stock per Bin <b className={T[tone(bp)]}>{fmt(bp)}</b></div>}
            {adm && <Btn cls="s mt" icon="set" data-act="watch-edit" aria-label={`Ubah pantauan area ${e.w.area}`} onClick={() => editWatch(e.w.id)}>Ubah</Btn>}
          </section>
        );
      })}</div>
      {adm && <Cfg />}
      {arsip.length > 0 && (
        <Card title="Pantauan yang dihentikan" desc="8 terakhir. Riwayat perubahan ada di tab Riwayat.">
          {arsip.map((e) => <div className="r mt" key={e.w.id}><span>Area {e.w.area} · {fdy(e.start)}–{fdy(e.due)}</span><span className="mut">{e.A}/{e.T} rak</span></div>)}
        </Card>
      )}
    </>
  );
}
/* Pengaturan pantauan (Admin): durasi bawaan dan peringatan sebelum deadline */
function Cfg() {
  const c = conf(), [f, setF] = useState({ days: String(c.watchDays), warn: String(c.watchWarn) });
  return (
    <Card title="Pengaturan pantauan" desc="Berlaku untuk semua pantauan." id="watch-cfg">
      <label htmlFor="wcd">Durasi bawaan (hari)</label><input type="number" id="wcd" min="1" max="60" inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} />
      <label htmlFor="wcw">Ingatkan berapa hari sebelum deadline (0 = tanpa pengingat)</label><input type="number" id="wcw" min="0" max="14" inputMode="numeric" value={f.warn} onChange={(e) => setF({ ...f, warn: e.target.value })} />
      <Btn cls="mt" data-act="watch-cfg" onClick={() => saveWatchCfg(f)}>Simpan pengaturan</Btn>
      <Note kind="in" cls="mt mb-0!">Pengingat muncul di Monitor dan notifikasi PIC area itu.</Note>
    </Card>
  );
}

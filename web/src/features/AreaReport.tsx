/* Laporan hasil SO per area untuk Supervisor/Manager (bagian atas Dashboard). Hanya baca. Rumus: lihat docs/KPI.md. */
import { useState } from "react";
import type { DoneMap, Entry, Row } from "../lib/types.ts";
import { addDays, dayStart, fdt, fdy, today, ymd, dateVal } from "../lib/util.ts";
import { allRacks, asOf, conf, owner, pname, primary } from "../domain/derive.ts";
import { KPI_TARGET, KPI_WARN, areaKpi, itemOk, sumKpi, verdict, type Kpi, type Tone } from "../domain/kpi.ts";
import { DEMO, R } from "../store/state.ts";
import { Btn, FilterBar, FilterSelect, Seg } from "../components/ui.tsx";

const TEXT: Record<Tone, string> = { ok: "text-ok", wa: "text-wa", er: "text-er", none: "text-tx" };
const LABEL: Record<Tone, string> = { ok: "Sesuai target", wa: "Waspada", er: "Perlu tindakan", none: "" };
const fmt = (p: number | null) => (p == null ? "–" : `${p.toFixed(1).replace(/\.0$/, "")}%`);
const longDay = (t: number) => new Date(t).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

type AreaRow = { code: string; master: number; codes: string[]; k: Kpi };
function areaRows(done: DoneMap): AreaRow[] {
  const by = new Map<string, string[]>();
  Object.entries(allRacks()).forEach(([c, r]) => { const l = by.get(r.area); if (l) l.push(c); else by.set(r.area, [c]); });
  return conf().areas.filter((a) => a.active).map((a) => { const codes = by.get(a.code) || []; return { code: a.code, master: a.master, codes, k: areaKpi(codes, done, a.master) }; });
}

const Pc = ({ ok, k }: { ok: number; k: Kpi }) => { const v = verdict(ok, k.done, k.total); return <b className={`tabular-nums ${TEXT[v.tone]}`}>{fmt(v.p)}</b>; };

/* satu indikator: persentase, bar tiga warna (sesuai / tidak sesuai / belum dicek), lalu jumlah rak masing-masing */
function Metric({ id, label, ok, k }: { id: string; label: string; ok: number; k: Kpi }) {
  const v = verdict(ok, k.done, k.total), bad = k.done - ok, w = (n: number) => `${k.total ? (n / k.total) * 100 : 0}%`;
  const note = !k.total ? "Belum ada data rak" : !k.done ? "Belum ada rak dicek" : [LABEL[v.tone], v.wait ? `Sementara, ${v.wait} rak belum dicek` : ""].filter(Boolean).join(" · ");
  return (
    <div className="mt-3" data-kpi={id}>
      <div className="flex items-baseline justify-between gap-2"><span className="text-sm font-semibold">{label}</span><b className={`text-[26px] leading-none tabular-nums ${TEXT[v.tone]}`} data-pct>{fmt(v.p)}</b></div>
      <div className="bar flex" aria-hidden="true"><i className="rounded-none!" style={{ width: w(ok) }} /><i className="rounded-none!" style={{ width: w(bad), background: "var(--er)" }} /></div>
      <div className="flex flex-wrap gap-x-3 text-sm">
        <span className="text-ok">Sesuai <b data-n="ok">{ok}</b></span>
        <span className="text-er">Tidak sesuai <b data-n="bad">{bad}</b></span>
        <span className="text-mut">Belum dicek <b data-n="wait">{v.wait}</b></span>
      </div>
      <div className={`text-sm font-medium ${v.tone === "none" ? "text-mut" : TEXT[v.tone]}`}>{note}</div>
    </div>
  );
}

const why = (r: Row) => (r.x ? "Barang di luar sistem" : !itemOk(r) ? (+r.act > 0 ? "Ada fisik, sistem 0" : "Tidak ada di rak") : "Qty beda");
function RackIssue({ c, e }: { c: string; e: Entry; key?: string }) {
  return (
    <div className="it" data-issue={c}><div>
      <b>{c}</b><div className="mut">{pname(e.pic) || e.name} · {fdt(e.t)}</div>
      {e.rows.filter((r) => r.x || r.act !== r.sys).map((r, i) => <div className="mt-1.5 text-sm" key={i}><span className={`tg ${itemOk(r) ? "w" : "od"}`}>{why(r)}</span> {r.name}<div className="mut">{r.sku} · sistem {+r.sys} → fisik {+r.act}</div></div>)}
    </div></div>
  );
}
/* daftar rak bermasalah; isinya baru dirender saat dibuka */
function Issues({ k, done }: { k: Kpi; done: DoneMap }) {
  const [open, setOpen] = useState(false); if (!k.diff.length) return null;
  const bad = new Set(k.itemDiff), qtyOnly = k.diff.filter((c) => !bad.has(c));
  const group = (title: string, codes: string[]) => codes.length > 0 && <><div className="mt-3 text-sm font-semibold">{title} ({codes.length} rak)</div>{codes.map((c) => <RackIssue key={c} c={c} e={done[c].e} />)}</>;
  return (
    <details className="mt-3" onToggle={(ev) => setOpen((ev.target as HTMLDetailsElement).open)}>
      <summary className="text-sm text-pri">Lihat rak bermasalah ({k.diff.length})</summary>
      {open && <><div className="mut mt">Baris item sesuai: {k.lineOk} dari {k.lines}</div>{group("Item tidak sesuai", k.itemDiff)}{group("Item sesuai, qty beda", qtyOnly)}</>}
    </details>
  );
}

function Daily({ day }: { day: number }) {
  const [area, setArea] = useState("");
  const days = [...Array(7)].map((_, i) => addDays(dayStart(day), -i));
  return (
    <div className="cd" id="kpi-daily">
      <div className="r"><b>Perkembangan 7 hari</b></div>
      <div className="mt flex"><FilterSelect label="Area perkembangan harian" value={area} onChange={setArea} list={[["", "Semua area"], ...conf().areas.filter((a) => a.active).map((a): [string, string] => [a.code, "Area " + a.code])]} /></div>
      <table className="kt mt">
        <thead><tr><th>Tanggal</th><th>Dicek hari itu</th><th>Item</th><th>Bin</th></tr></thead>
        <tbody>{days.map((d) => {
          const { per, done } = asOf(d.getTime()), rows = areaRows(done).filter((a) => !area || a.code === area), k = sumKpi(rows.map((a) => a.k)), key = ymd(d);
          const fresh = rows.reduce((n, a) => n + a.codes.filter((c) => done[c] && ymd(done[c].e.t) === key).length, 0);
          return <tr key={key} data-day={key}><td>{d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}{per.start === d.getTime() && <div className="mut text-xs!">periode baru</div>}</td><td>{fresh} rak</td><td><Pc ok={k.itemOk} k={k} /></td><td><Pc ok={k.binOk} k={k} /></td></tr>;
        })}</tbody>
      </table>
      <div className="mut mt">Item dan Bin = posisi sampai akhir hari tersebut, dalam periodenya.</div>
    </div>
  );
}

export function AreaReport() {
  const [pick, setPick] = useState(""); /* "" = hari ini (ikut berganti hari bila aplikasi dibiarkan terbuka) */
  const now = today(), yesterday = ymd(addDays(dayStart(Date.now()), -1)), date = pick || now, day = dateVal(date);
  const { per, done } = asOf(day), rows = areaRows(done), all = sumKpi(rows.map((a) => a.k)), s = primary();
  const lastDay = addDays(dayStart(per.start), -1), prev = !all.done && s.freq !== "sekali" ? asOf(lastDay.getTime()) : null;
  const range = per.end === Infinity ? `sejak ${fdy(per.start)}` : per.end - per.start <= 864e5 * 1.5 ? fdy(per.start) : `${fdy(per.start)} – ${fdy(addDays(new Date(per.end), -1).getTime())}`;
  const set = (v: string) => setPick(v === now ? "" : v);
  return (
    <section aria-label="Hasil per area">
      {!R.db && !DEMO && <div className="al" id="kpi-local">Angka di sini hanya dari data <b>di perangkat ini</b>. Hasil SO dari HP lain belum ikut.</div>}
      <FilterBar label="Tanggal laporan">
        <Seg label="Tanggal cepat" value={date} onChange={set} options={[[now, "Hari ini"], [yesterday, "Kemarin"]]} />
        <input type="date" id="kpi-date" className="fs" aria-label="Posisi per tanggal" max={now} value={date} onChange={(e) => set(e.target.value && e.target.value < now ? e.target.value : now)} />
      </FilterBar>
      <div className="mb-3"><b>Posisi {longDay(day)}</b><div className="mut">Periode {s.name}: {range}. Persentase = rak sesuai ÷ total rak area.</div></div>
      {prev && Object.keys(prev.done).length > 0 && <div className="al in">Belum ada rak dicek pada periode ini. <Btn cls="s sm mt" data-act="kpi-prev" onClick={() => set(ymd(lastDay))}>Lihat hasil akhir periode lalu</Btn></div>}

      <div className="cd" id="kpi-sum">
        <b>Ringkasan per area</b>
        <table className="kt mt">
          <thead><tr><th>Area</th><th>Rak dicek</th><th>Item</th><th>Bin</th></tr></thead>
          <tbody>{rows.map((a) => <tr key={a.code} data-row={a.code}><td><b>{a.code}</b></td><td>{a.k.done}/{a.k.total}</td><td><Pc ok={a.k.itemOk} k={a.k} /></td><td><Pc ok={a.k.binOk} k={a.k} /></td></tr>)}</tbody>
          <tfoot><tr data-row="all"><td><b>Semua</b></td><td>{all.done}/{all.total}</td><td><Pc ok={all.itemOk} k={all} /></td><td><Pc ok={all.binOk} k={all} /></td></tr></tfoot>
        </table>
        <div className="mut mt"><b>Item</b> = kesesuaian item. <b>Bin</b> = item dan qty sama persis. Target {KPI_TARGET}%, di bawah {KPI_WARN}% perlu tindakan.</div>
      </div>

      <h2>Detail per area</h2>
      <div className="cd" id="kpi-all">
        <div className="r"><b>Semua area</b><span className="mut text-right">{all.done}/{all.total} rak SO</span></div>
        <Metric id="item" label="Kesesuaian Item" ok={all.itemOk} k={all} /><Metric id="bin" label="Stock per Bin" ok={all.binOk} k={all} />
      </div>
      <div className="cols" id="kpi-area">{rows.map((a) => (
        <div className="cd" key={a.code} data-area={a.code}>
          <div className="r"><b>Area {a.code}</b><span className="mut text-right">{a.k.total ? `${a.k.done}/${a.k.total} rak SO` : "belum ada data"}</span></div>
          <div className="mut">{owner(a.code)?.name || "Tanpa PIC"}</div>
          <Metric id="item" label="Kesesuaian Item" ok={a.k.itemOk} k={a.k} /><Metric id="bin" label="Stock per Bin" ok={a.k.binOk} k={a.k} />
          {a.master > 0 && a.k.racks !== a.master && <div className="mut mt text-wa!" data-warn>{a.k.racks > a.master ? `Data rak ${a.k.racks}, master ${a.master}: total memakai ${a.k.total}. Admin perlu memperbarui master di Pengaturan.` : `Data rak baru ${a.k.racks} dari ${a.master} (master).`}</div>}
          <Issues k={a.k} done={done} />
        </div>
      ))}</div>
      <Daily day={day} />
    </section>
  );
}

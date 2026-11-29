import { useState } from "react";
import type { Alert, Entry } from "../lib/types.ts";
import { fdt, nat } from "../lib/util.ts";
import { ST } from "../domain/config.ts";
import { activePics, allRacks, areasOf, conf, curDone, dq, entries, hasDif, owner, pname, primary, remain, roundMode, summary } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { Alerts, Bar, Chip, ChipRow, FilterBar, FilterSelect, Pill, SearchBox, Seg, Stats } from "../components/ui.tsx";

export function EntryLine({ e }: { e: Entry; key?: string }) {
  return <div className="it"><div><b>{e.rack}</b> · {pname(e.pic) || e.name}<div className="mut">{fdt(e.t)} · {e.a === "batal" ? "SO dibatalkan" : hasDif(e) ? `Selisih ${dq(e)} pcs (${e.type === "item" ? "Item" : "Stock"})` : "Sesuai"}</div></div></div>;
}
export const activity = (limit: number) => entries().slice(-limit).reverse();

/* Tugas rak (hanya baca): mode putaran = status tertutup/terbuka saat ini; mode siklus = periode jadwal terpilih */
function Tasks({ scheduleId }: { scheduleId: string }) {
  const [filter, setFilter] = useState("todo"), [pic, setPic] = useState(""), [q, setQ] = useState("");
  const s = conf().sched.find((x) => x.id === scheduleId)!, sum = summary(s), rows = sum.rows, done = roundMode() ? curDone() : sum.done, inScope = new Set(rows.map((x) => x.p.id));
  const list = Object.entries(allRacks()).map(([c, r]) => ({ c, area: r.area, who: owner(r.area), d: done[c]?.e }))
    .filter((t) => t.who && inScope.has(t.who.id) && (!pic || t.who.id === pic) && (!q || t.c.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => nat(a.c, b.c));
  const match = { todo: list.filter((t) => !t.d), done: list.filter((t) => t.d), diff: list.filter((t) => t.d && hasDif(t.d)) } as Record<string, typeof list>;
  const shown = match[filter];
  return (
    <>
      <FilterBar label="Filter tugas rak">
        <Seg label="Status tugas" value={filter} onChange={setFilter} options={([["todo", "Belum SO"], ["done", "Selesai"], ["diff", "Selisih"]] as const).map(([k, l]): [string, string] => [k, `${l} (${match[k].length})`])} />
        <FilterSelect label="Filter PIC" value={pic} onChange={setPic} list={[["", "Semua PIC"], ...activePics().map((p): [string, string] => [p.id, p.name])]} />
        <SearchBox placeholder="Cari kode rak" label="Cari tugas rak" value={q} onChange={setQ} />
      </FilterBar>
      <div className="cd" id="tasks">
        {shown.slice(0, 150).map((t) => <div className="it" key={t.c}><div><div className="r"><b>{t.c}</b><span className={`tg f0 ${t.d ? (hasDif(t.d) ? "w" : "ok") : ""}`}>{t.d ? (hasDif(t.d) ? `Selisih ${dq(t.d)} pcs` : "Selesai") : "Belum SO"}</span></div><div className="mut">Area {t.area} · {t.who!.name}{t.d ? ` · ${fdt(t.d.t)} oleh ${pname(t.d.pic) || t.d.name}` : ""}</div></div></div>)}
        {!shown.length && <div className="mut">Tidak ada rak pada filter ini.</div>}
        {shown.length > 150 && <div className="mut mt">Menampilkan 150 dari {shown.length} rak. Persempit dengan filter.</div>}
      </div>
    </>
  );
}

export function Monitor({ al }: { al: Alert[] }) {
  const [view, setView] = useState("sum");
  const act = conf().sched.filter((s) => s.active); if (!act.length) return <div className="cd">Belum ada deadline aktif.</div>;
  const s = act.find((x) => x.id === S.sched) || act.find((x) => x.id === primary().id) || act[0], { per, rows, T, A, actual, pc, all } = summary(s);
  const count = (k: string) => rows.filter((x) => x.r.st === k).length, order = { od: 0, ns: 1, ip: 2, soon: 3, ok: 4, none: 5 };
  return (
    <>
      {!(window as any).claude && <div className="al in">Mode lokal: yang tampil hanya data di perangkat ini. Data dari HP PIC masuk otomatis jika aplikasi dibuka dari link yang dibagikan.</div>}
      <FilterBar bare label="Tampilan dan deadline">
        <Seg label="Tampilan" value={view} onChange={setView} options={[["sum", "Ringkasan"], ["task", "Tugas rak"]]} />
        <ChipRow label="Deadline" cls="md:flex-1 md:basis-0">{act.map((x) => <Chip key={x.id} on={x.id === s.id} onClick={() => { S.sched = x.id; emit(); }}>{x.name}</Chip>)}</ChipRow>
      </FilterBar>
      {view === "task" ? <Tasks scheduleId={s.id} /> : <>
        <div className="cd"><div className="r"><span className="mut">Progress seluruh PIC</span><span className="f0"><Pill r={all} /></span></div><div className="big">{pc}%</div><Bar a={A} b={T} /><Stats items={[[T, "Target rak"], [actual, "Actual"], [T - A, "Kurang"]]} /><div className="mut">Batas {fdt(per.due)}{T > 0 && <> · <b>{remain(all)}</b></>}</div></div>
        <div className="chips">{(["ns", "ip", "ok", "od"] as const).map((k) => <span key={k} className={`tg ${ST[k][1]}`}>{ST[k][0]}: {count(k)}</span>)}</div>
        {al.length > 0 && <><h2>Notifikasi</h2><Alerts list={al} /></>}
        <h2>Per PIC</h2>
        {[...rows].sort((a, b) => order[a.r.st] - order[b.r.st] || nat(a.p.name, b.p.name)).map(({ p, r, m }) => (
          <div className="cd" key={p.id}>
            <div className="r"><b>{p.name}</b><span className="f0"><Pill r={r} /></span></div><div className="mut">Area {areasOf(p.id).join(", ") || "-"}</div>
            {r.st !== "none" && <><Stats items={[[r.T, "Target"], [r.A, "Actual"], [r.left, "Kurang"]]} /><Bar a={r.A} b={r.T} /><div className="mut"><b>{remain(r)}</b> · {r.diff} rak selisih{r.last ? ` · terakhir ${fdt(r.last)}` : ""}{r.other ? ` · ${r.other} rak dikerjakan PIC lain` : ""}</div>{m && <div className="mut text-er!">Periode lalu: {m.A}/{m.T} rak</div>}</>}
          </div>
        ))}
        {!rows.length && <div className="cd">Belum ada PIC aktif untuk deadline ini.</div>}
        <h2>Aktivitas terbaru</h2><div className="cd">{activity(10).map((e) => <EntryLine key={e.id} e={e} />)}{!entries().length && <div className="mut">Belum ada.</div>}</div>
      </>}
    </>
  );
}

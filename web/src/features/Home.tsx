import type { Alert } from "../lib/types.ts";
import { addDays, dayStart, fdt, fdy, ymd } from "../lib/util.ts";
import { areaObj, areasOf, conf, curDone, cycle, entries, me, mine, primary, remain, roundMode, scopeOf, statusOf } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { startSO } from "../store/rack.ts";
import { Alerts, Bar, Btn, Pill, Stats, run } from "../components/ui.tsx";

export function Week({ pid }: { pid?: string }) {
  const md = entries().filter((e) => e.a === "ok" && (!pid || e.pic === pid)), W = [...Array(7)].map((_, i) => addDays(dayStart(Date.now()), i - 6));
  const cnt = W.map((d) => new Set(md.filter((e) => ymd(e.t) === ymd(d)).map((e) => e.rack)).size), mx = Math.max(1, ...cnt);
  return <div className="cd"><b>7 hari terakhir</b><div className="wk">{W.map((d, i) => <div key={i} className={i === 6 ? "tdy" : ""}><i style={{ height: Math.round((cnt[i] / mx) * 36) + 4 }} /><b>{cnt[i]}</b><span>{d.toLocaleDateString("id-ID", { weekday: "short" })}</span></div>)}</div></div>;
}
export function Home({ al }: { al: Alert[] }) {
  const p = me()!, areas = areasOf(p.id), rs = mine(), s = primary(), done = curDone(), per = cycle();
  const toTab = (tab: string, area?: string) => run(() => { if (area !== undefined) S.area = area; S.tab = tab; emit(); });
  if (!areas.length) return <><Alerts list={al} /><div className="cd"><b>Belum ada area untukmu.</b><div className="mut">Minta Admin menugaskan area di Pengaturan → Area & Rak.</div></div></>;
  if (!rs.length) return <div className="cd"><b>Belum ada data rak untuk area {areas.join(", ")}.</b><div className="mut">Data masuk otomatis setelah di-import, atau import sendiri file Informasi Rak.</div><Btn cls="mt" onClick={() => { S.tab = "data"; emit(); }}>Ke Data</Btn></div>;
  const pd = rs.filter(([c]) => !done[c]).length, now = Date.now();
  return (
    <>
      <Alerts list={al} />
      {pd ? <Btn cls="o mb-2.5 min-h-16.5! text-xl" onClick={startSO}>Mulai SO rak berikutnya ({pd})</Btn> : <div className="al in">{roundMode() ? "Semua rak di areamu sudah SO. Rak muncul lagi setelah Admin memulai putaran baru." : "Semua rak di areamu sudah SO pada siklus ini."} Unduh file di tab Hasil.</div>}
      {conf().sched.filter((x) => x.active && scopeOf(x).some((q) => q.id === p.id)).sort((a, b) => Number(b.id === s.id) - Number(a.id === s.id)).map((x) => {
        const r = statusOf(x, p.id), days = Math.max(1, Math.ceil((r.due - now) / 864e5)), tip = x.id === s.id && r.left && now < r.due && days > 1 ? ` · saran ${Math.ceil(r.left / days)} rak per hari` : "";
        return <div className="cd" key={x.id}><div className="r"><b>{x.name}</b><span className="f0"><Pill r={r} /></span></div><Stats items={[[r.T, "Target"], [r.A, "Actual"], [r.left, "Sisa rak"]]} /><Bar a={r.A} b={r.T} /><div className="mut">Batas {fdt(r.due)} · <b>{remain(r)}</b>{tip}</div></div>;
      })}
      <Week pid={p.id} />
      <h2>Per area</h2>
      {areas.map((a) => {
        const x = mine(a), n = x.filter(([c]) => done[c]).length, m = areaObj(a)!.master;
        return <div className="cd cursor-pointer" key={a} data-area={a} role="button" tabIndex={0} onClick={() => toTab("rak", a)} onKeyDown={(e) => { if (e.key === "Enter") toTab("rak", a); }}><div className="r"><b>Area {a}</b><span className="mut text-right">{x.length ? `${n}/${x.length} rak` : "belum ada data"}</span></div><Bar a={n} b={x.length} />{x.length > 0 && m > 0 && x.length !== m && <div className="mut text-wa!">Data WMS: {x.length} rak, master: {m} rak</div>}</div>;
      })}
      <div className="mut my-2">{roundMode() ? "Rak yang sudah SO tidak muncul lagi, juga setelah import ulang, sampai Admin memulai putaran baru." : `Status rak diulang otomatis setiap siklus ${s.name} (sejak ${fdy(per.start)}).`}</div>
      <details className="cd"><summary>Cara pakai (3 langkah)</summary><ol><li>Ketuk tombol <b>Mulai SO</b>.</li><li>Hitung barang di rak. Jumlah sama? Ketuk <b>Semua Sesuai</b>. Beda? Ubah angkanya. Ada barang lain? Ketuk <b>+ Barang lain</b>.</li><li>Kalau sudah, buka tab <b>Hasil</b> dan unduh file adjustment.</li></ol></details>
    </>
  );
}

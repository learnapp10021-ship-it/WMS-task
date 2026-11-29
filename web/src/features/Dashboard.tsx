import type { Alert } from "../lib/types.ts";
import { fdt } from "../lib/util.ts";
import { ROLE } from "../domain/config.ts";
import { allRacks, conf, curDone, hasDif, owner, primary, remain, summary } from "../domain/derive.ts";
import { Alerts, Bar, Card, Pill, Stats, Table } from "../components/ui.tsx";
import { Week } from "./Home.tsx";
import { KPI_TARGET, KPI_WARN, areaKpi, pct, sumKpi, tone, type Kpi, type Tone } from "../domain/kpi.ts";

const TONE: Record<Tone, { c: string; v: string; l: string }> = {
  ok: { c: "text-ok", v: "var(--ok)", l: "Sesuai target" }, wa: { c: "text-wa", v: "#dc6803", l: "Waspada" },
  er: { c: "text-er", v: "var(--er)", l: "Perlu tindakan" }, none: { c: "text-mut", v: "var(--bd)", l: "Belum ada data" },
};
const fmt = (p: number | null) => (p == null ? "–" : `${p.toFixed(1).replace(/\.0$/, "")}%`);
/* satu indikator KPI: label, persentase berwarna, bar, dan rincian jumlah. inTable: label disembunyikan bila sudah ada judul kolom */
function KpiRow({ label, ok, n, unit, id, inTable }: { label: string; ok: number; n: number; unit: string; id: string; inTable?: boolean }) {
  const p = pct(ok, n), t = TONE[tone(p)];
  return (
    <div className={inTable ? "sub py-1" : ""} data-kpi={id}>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-[13px] font-medium text-tx2 ${inTable ? "mo" : ""}`}>{label}</span>
        <b className={`${inTable ? "text-base" : "text-2xl"} leading-tight tabular-nums ${t.c}`}>{fmt(p)}</b>
      </div>
      <div className="bar my-1!"><i style={{ width: `${p ?? 0}%`, background: t.v }} /></div>
      <div className="mut text-xs!">{n ? `${ok} dari ${n} ${unit} sesuai` : "Belum ada rak selesai"} · <span className={`font-semibold ${t.c}`}>{t.l}</span></div>
    </div>
  );
}
const rows = (k: Kpi, inTable?: boolean) => <><KpiRow id="item" label="Kesesuaian Item" ok={k.lineOk} n={k.lines} unit="item" inTable={inTable} /><KpiRow id="bin" label="Stock per Bin" ok={k.binOk} n={k.bins} unit="bin" inTable={inTable} /></>;

export function Dashboard({ al }: { al: Alert[] }) {
  const racks = Object.entries(allRacks()), done = curDone(), finished = racks.filter(([c]) => done[c]);
  const areas = conf().areas.filter((a) => a.active), free = areas.filter((a) => !owner(a.code)), active = conf().people.filter((p) => p.active);
  const kp = areas.map((a): [typeof a, Kpi] => [a, areaKpi(racks.filter(([, r]) => r.area === a.code).map(([c]) => c), done)]), all = sumKpi(kp.map(([, k]) => k));
  return (
    <>
      <Alerts list={al} />
      <div className="cols">
        <Card id="kpi" title="Rak pada siklus ini" desc={`Siklus utama: ${primary().name}`}><Stats items={[[racks.length, "Total rak"], [finished.length, "Sudah SO"], [finished.filter(([c]) => hasDif(done[c].e)).length, "Rak selisih"]]} /><Bar a={finished.length} b={racks.length} cls="mb-0!" /></Card>
        <Card title="Pengguna & area" desc={`${areas.length} area aktif · ${free.length ? `tanpa PIC: ${free.map((a) => a.code).join(", ")}` : "semua punya PIC"}`}><Stats items={[...(["pic", "supervisor", "admin"] as const).map((r): [number, string] => [active.filter((p) => p.role === r).length, ROLE[r] + " aktif"])]} /></Card>
      </div>
      <h2>KPI akurasi per area</h2>
      <div className="mut mb-2.5">Dari rak yang sudah selesai SO pada siklus ini. Target {KPI_TARGET}% · waspada di bawah {KPI_TARGET}% · perlu tindakan di bawah {KPI_WARN}%.</div>
      <Card id="kpi-all" title="Semua area" actions={<span className="mut num">{all.done}/{all.racks} rak selesai SO</span>}>
        <div className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">{rows(all)}</div>
      </Card>
      <section className="cd flush tbl" style={{ "--cols": "minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.4fr) minmax(0,1.4fr) minmax(0,.9fr)" } as any} aria-label="KPI per area">
        <div className="th" aria-hidden="true"><span>Area & PIC</span><span>Progres SO</span><span>Kesesuaian Item</span><span>Stock per Bin</span><span>Bin selisih</span></div>
        <div id="kpi-area">{kp.map(([a, k]) => (
          <div className="tr" key={a.code} data-area={a.code}>
            <div><b className="clip">Area {a.code}</b><span className="mut clip">{owner(a.code)?.name || "Tanpa PIC"}</span></div>
            <div className="end min-w-28">
              <span className="mut num">{k.racks ? `${k.done}/${k.racks} rak SO` : "belum ada data"}</span>
              <Bar a={k.done} b={k.racks} cls="my-1!" />
              {k.racks > 0 && a.master > 0 && k.racks !== a.master && <span className="block text-xs text-wa">master {a.master} rak</span>}
            </div>
            {rows(k, true)}
            <div className={`sub text-xs text-mut ${k.diff.length ? "" : "max-sm:hidden!"}`}>{k.diff.length > 0 ? <><span className="mo">Bin selisih ({k.diff.length}): </span>{k.diff.slice(0, 4).join(", ")}{k.diff.length > 4 ? ` +${k.diff.length - 4}` : ""}</> : "–"}</div>
          </div>
        ))}</div>
      </section>
      <div className="split">
        <Card flush title="Deadline aktif">
          <Table cols="minmax(130px,1.5fr) 64px minmax(110px,1fr) minmax(150px,1.5fr) 104px" head={["Deadline", ["Progres", "right"], "Rak target", "Batas", "Status"]}>
            {conf().sched.filter((s) => s.active).map((s) => { const x = summary(s); return (
              <div className="tr" key={s.id}>
                <b className="truncate">{s.name}</b>
                <b className="dk right num">{x.pc}%</b>
                <div className="sub"><span className="mut num"><span className="mo">{x.pc}% · </span>{x.A}/{x.T} rak target</span><Bar a={x.A} b={x.T} cls="my-1!" /></div>
                <span className="sub mut">batas {fdt(x.per.due)}{x.T > 0 && ` · ${remain(x.all)}`}</span>
                <span className="end"><Pill r={x.all} /></span>
              </div>
            ); })}
          </Table>
        </Card>
        <Week />
      </div>
    </>
  );
}

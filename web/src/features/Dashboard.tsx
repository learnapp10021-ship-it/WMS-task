import type { Alert } from "../lib/types.ts";
import { fdt } from "../lib/util.ts";
import { ROLE } from "../domain/config.ts";
import { allRacks, areaObj, conf, curDone, cycleDone, hasDif, owner, primary, remain, roundMode, summary } from "../domain/derive.ts";
import { Alerts, Bar, Pill, Stats } from "../components/ui.tsx";
import { Week } from "./Home.tsx";
import { KPI_TARGET, KPI_WARN, areaKpi, pct, sumKpi, tone, type Kpi, type Tone } from "../domain/kpi.ts";

const TONE: Record<Tone, { c: string; v: string; l: string }> = {
  ok: { c: "text-ok", v: "var(--ok)", l: "Sesuai target" }, wa: { c: "text-wa", v: "#d97706", l: "Waspada" },
  er: { c: "text-er", v: "var(--er)", l: "Perlu tindakan" }, none: { c: "text-mut", v: "var(--bd)", l: "Belum ada data" },
};
const fmt = (p: number | null) => (p == null ? "–" : `${p.toFixed(1).replace(/\.0$/, "")}%`);
/* satu indikator KPI: label, persentase berwarna, bar, dan rincian jumlah */
function KpiRow({ label, ok, n, unit, id }: { label: string; ok: number; n: number; unit: string; id: string }) {
  const p = pct(ok, n), t = TONE[tone(p)];
  return (
    <div className="mt-3" data-kpi={id}>
      <div className="flex items-baseline justify-between gap-2"><span className="text-sm font-medium">{label}</span><b className={`text-[22px] leading-none tabular-nums ${t.c}`}>{fmt(p)}</b></div>
      <div className="bar"><i style={{ width: `${p ?? 0}%`, background: t.v }} /></div>
      <div className="mut">{n ? `${ok} dari ${n} ${unit} sesuai` : "Belum ada rak selesai"} · <span className={`font-semibold ${t.c}`}>{t.l}</span></div>
    </div>
  );
}
const Rows = ({ k }: { k: Kpi }) => <><KpiRow id="item" label="Kesesuaian Item" ok={k.lineOk} n={k.lines} unit="item" /><KpiRow id="bin" label="Stock per Bin" ok={k.binOk} n={k.bins} unit="bin" /></>;

export function Dashboard({ al }: { al: Alert[] }) {
  const racks = Object.entries(allRacks()), done = cycleDone(), closed = curDone(), finished = racks.filter(([c]) => done[c]);
  const areas = conf().areas.filter((a) => a.active), free = areas.filter((a) => !owner(a.code)), active = conf().people.filter((p) => p.active);
  const kp = areas.map((a): [typeof a, Kpi] => [a, areaKpi(racks.filter(([, r]) => r.area === a.code).map(([c]) => c), done)]), all = sumKpi(kp.map(([, k]) => k));
  return (
    <>
      <h1>Dashboard</h1>
      <div className="mut mb-2.5">Siklus utama: {primary().name}</div>
      <Alerts list={al} />
      <div className="cols">
        <div className="cd" id="kpi"><b>Rak pada siklus ini</b><Stats items={[[racks.length, "Total rak"], [finished.length, "Sudah SO"], [finished.filter(([c]) => hasDif(done[c].e)).length, "Rak selisih"]]} /><Bar a={finished.length} b={racks.length} /></div>
        <div className="cd"><b>Pengguna & area</b><Stats items={[...(["pic", "supervisor", "admin"] as const).map((r): [number, string] => [active.filter((p) => p.role === r).length, ROLE[r] + " aktif"])]} /><div className="mut">{areas.length} area aktif · {free.length ? `tanpa PIC: ${free.map((a) => a.code).join(", ")}` : "semua punya PIC"}</div></div>
      </div>
      <h2>KPI akurasi per area</h2>
      <div className="mut mb-2.5">Dari rak yang sudah selesai SO pada siklus ini. Target {KPI_TARGET}% · waspada di bawah {KPI_TARGET}% · perlu tindakan di bawah {KPI_WARN}%.</div>
      <div className="cd" id="kpi-all">
        <div className="r"><b>Semua area</b><span className="mut text-right">{all.done}/{all.racks} rak selesai SO</span></div>
        <Rows k={all} />
      </div>
      <div className="cols" id="kpi-area">{kp.map(([a, k]) => (
        <div className="cd" key={a.code} data-area={a.code}>
          <div className="r"><b>Area {a.code}</b><span className="mut text-right">{k.racks ? `${k.done}/${k.racks} rak SO` : "belum ada data"}</span></div>
          <div className="mut">{owner(a.code)?.name || "Tanpa PIC"}</div>
          <Rows k={k} />
          {k.diff.length > 0 && <div className="mut mt-2.5">Bin selisih ({k.diff.length}): {k.diff.slice(0, 4).join(", ")}{k.diff.length > 4 ? ` +${k.diff.length - 4}` : ""}</div>}
        </div>
      ))}</div>
      <h2>Deadline aktif</h2>
      <div className="cols">{conf().sched.filter((s) => s.active).map((s) => { const x = summary(s); return <div className="cd" key={s.id}><div className="r"><b>{s.name}</b><span className="f0"><Pill r={x.all} /></span></div><div className="big">{x.pc}%</div><Bar a={x.A} b={x.T} /><div className="mut">{x.A}/{x.T} rak target · batas {fdt(x.per.due)}{x.T > 0 && ` · ${remain(x.all)}`}</div></div>; })}</div>
      <h2>Progress per area{roundMode() ? " (putaran berjalan)" : ""}</h2>
      <div className="cols">{areas.map((a) => { const x = racks.filter(([, r]) => r.area === a.code), n = x.filter(([c]) => closed[c]).length, m = areaObj(a.code)!.master; return <div className="cd" key={a.code}><div className="r"><b>Area {a.code}</b><span className="mut text-right">{x.length ? `${n}/${x.length} rak` : "belum ada data"}</span></div><Bar a={n} b={x.length} /><div className="mut">{owner(a.code)?.name || "Tanpa PIC"}{x.length > 0 && m > 0 && x.length !== m ? ` · master ${m} rak` : ""}</div></div>; })}</div>
      <Week />
    </>
  );
}

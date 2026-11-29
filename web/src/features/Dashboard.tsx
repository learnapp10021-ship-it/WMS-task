import type { Alert } from "../lib/types.ts";
import { fdt } from "../lib/util.ts";
import { ROLE } from "../domain/config.ts";
import { allRacks, areaObj, conf, curDone, hasDif, owner, remain, summary } from "../domain/derive.ts";
import { Alerts, Bar, Pill, Stats } from "../components/ui.tsx";
import { Week } from "./Home.tsx";
import { AreaReport } from "./AreaReport.tsx";

export function Dashboard({ al }: { al: Alert[] }) {
  const racks = Object.entries(allRacks()), done = curDone(), finished = racks.filter(([c]) => done[c]);
  const areas = conf().areas.filter((a) => a.active), free = areas.filter((a) => !owner(a.code)), active = conf().people.filter((p) => p.active);
  return (
    <>
      <h1>Dashboard</h1>
      <AreaReport />
      <h2>Pekerjaan hari ini</h2>
      <Alerts list={al} />
      <div className="cols">
        <div className="cd" id="kpi"><b>Rak pada siklus ini</b><Stats items={[[racks.length, "Rak di data"], [finished.length, "Sudah SO"], [finished.filter(([c]) => hasDif(done[c].e)).length, "Rak selisih"]]} /><Bar a={finished.length} b={racks.length} /></div>
        <div className="cd"><b>Pengguna & area</b><Stats items={[...(["pic", "supervisor", "admin"] as const).map((r): [number, string] => [active.filter((p) => p.role === r).length, ROLE[r] + " aktif"])]} /><div className="mut">{areas.length} area aktif · {free.length ? `tanpa PIC: ${free.map((a) => a.code).join(", ")}` : "semua punya PIC"}</div></div>
      </div>
      <h2>Deadline aktif</h2>
      <div className="cols">{conf().sched.filter((s) => s.active).map((s) => { const x = summary(s); return <div className="cd" key={s.id}><div className="r"><b>{s.name}</b><span className="f0"><Pill r={x.all} /></span></div><div className="big">{x.pc}%</div><Bar a={x.A} b={x.T} /><div className="mut">{x.A}/{x.T} rak target · batas {fdt(x.per.due)}{x.T > 0 && ` · ${remain(x.all)}`}</div></div>; })}</div>
      <h2>Progress per area (rak di data)</h2>
      <div className="cols">{areas.map((a) => { const x = racks.filter(([, r]) => r.area === a.code), n = x.filter(([c]) => done[c]).length, m = areaObj(a.code)!.master; return <div className="cd" key={a.code}><div className="r"><b>Area {a.code}</b><span className="mut text-right">{x.length ? `${n}/${x.length} rak` : "belum ada data"}</span></div><Bar a={n} b={x.length} /><div className="mut">{owner(a.code)?.name || "Tanpa PIC"}{x.length > 0 && m > 0 && x.length !== m ? ` · master ${m} rak` : ""}</div></div>; })}</div>
      <Week />
    </>
  );
}

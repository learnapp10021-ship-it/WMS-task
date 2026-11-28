import type { Area } from "../../lib/types.ts";
import { nat } from "../../lib/util.ts";
import { activePics, allRacks, areasOf, conf, owner, rackCount } from "../../domain/derive.ts";
import { S, emit } from "../../store/state.ts";
import { editArea, editRack, reassign } from "../../store/admin.ts";
import { Btn, Options, run } from "../../components/ui.tsx";

const picOptions = (): [string, string][] => [["", "Tanpa PIC"], ...activePics().map((p): [string, string] => [p.id, p.name])];
function OwnerSelect({ code }: { code: string }) {
  return <select id={`own_${code}`} data-own={code} aria-label={`PIC Area ${code}`} value={owner(code)?.id || ""} onChange={(e) => reassign(code, e.target.value)}><Options list={picOptions()} /></select>;
}
const sortAreas = (l: Area[]) => [...l].sort((a, b) => Number(b.active) - Number(a.active) || nat(a.code, b.code));

/* Assignment: pembagian area → PIC dalam satu layar, dengan beban rak per PIC */
export function Assignment() {
  const cnt = rackCount(), areas = sortAreas(conf().areas).filter((a) => a.active);
  return (
    <>
      <div className="cd"><b>Beban per PIC</b>{activePics().map((p) => { const a = areasOf(p.id); return <div className="it" key={p.id}><div><div className="r"><b>{p.name}</b><span className="mut text-right">{a.reduce((s, c) => s + (cnt[c] || 0), 0)} rak</span></div><div className="mut">{a.length ? "Area " + a.join(", ") : "Belum ada area"}</div></div></div>; })}</div>
      <div className="cd"><b>Penugasan area</b><div className="mut">Setiap pemindahan diminta konfirmasi dan tercatat di riwayat.</div>
        {areas.map((a) => <div className="r mt" key={a.code}><div className="max-w-28"><b>Area {a.code}</b><div className="mut">{cnt[a.code] || 0} rak</div></div><div><OwnerSelect code={a.code} /></div></div>)}
      </div>
    </>
  );
}
function RackSearch() {
  const q = S.rq.trim().toUpperCase(); if (!q) return null;
  const o = conf().racks, all = allRacks(), codes = [...new Set([...Object.keys(all), ...Object.keys(o)])].filter((c) => c.includes(q)).sort(nat).slice(0, 15);
  if (!codes.length) return <div className="mut mt">Rak tidak ditemukan.</div>;
  return <>{codes.map((c) => <button type="button" className="rk mt" key={c} onClick={() => run(() => editRack(c))}><span className="flex-1"><b>{c}</b> <span className="mut">Area {o[c]?.area || all[c]?.area || ""}</span>{o[c]?.off && <> <span className="tg w">Nonaktif</span></>}</span><span className="mut">Ubah ›</span></button>)}</>;
}
export function AreaRack() {
  const cnt = rackCount();
  return (
    <>
      <div className="r mb-2.5"><Btn onClick={() => editArea("")}>+ Tambah area</Btn><Btn cls="s" onClick={() => editRack("")}>+ Tambah rak</Btn></div>
      <div className="cd"><label htmlFor="rq" className="mt-0!">Cari rak untuk diubah</label><input type="text" id="rq" placeholder="Contoh: A1-03" value={S.rq} onChange={(e) => { S.rq = e.target.value; emit(); }} /><div id="rl"><RackSearch /></div></div>
      {sortAreas(conf().areas).map((a) => (
        <div className={`cd ${a.active ? "" : "opacity-65"}`} key={a.code}>
          <div className="r"><div><b>Area {a.code}</b>{!a.active && <> <span className="tg w">Nonaktif</span></>}<div className="mut">{cnt[a.code] || 0} rak{a.master ? ` · master ${a.master}` : ""}</div></div><Btn cls="s sm f0" data-area-edit={a.code} onClick={() => editArea(a.code)}>Ubah</Btn></div>
          {a.active && <><label htmlFor={`own_${a.code}`}>PIC penanggung jawab</label><OwnerSelect code={a.code} /></>}
        </div>
      ))}
    </>
  );
}

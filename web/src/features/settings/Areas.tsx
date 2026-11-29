import type { Area } from "../../lib/types.ts";
import { nat } from "../../lib/util.ts";
import { activePics, allRacks, areasOf, conf, owner, rackCount } from "../../domain/derive.ts";
import { S, repaint } from "../../store/state.ts";
import { editArea, editRack, reassign } from "../../store/admin.ts";
import { useDebouncedInput } from "../../lib/hooks.ts";
import { Btn, Card, Options, SearchBox, Table, run } from "../../components/ui.tsx";

const picOptions = (): [string, string][] => [["", "Tanpa PIC"], ...activePics().map((p): [string, string] => [p.id, p.name])];
function OwnerSelect({ code }: { code: string }) {
  return <select id={`own_${code}`} data-own={code} aria-label={`PIC Area ${code}`} value={owner(code)?.id || ""} onChange={(e) => reassign(code, e.target.value)}><Options list={picOptions()} /></select>;
}
const sortAreas = (l: Area[]) => [...l].sort((a, b) => Number(b.active) - Number(a.active) || nat(a.code, b.code));

/* Assignment: pembagian area → PIC dalam satu layar, dengan beban rak per PIC */
export function Assignment() {
  const cnt = rackCount(), areas = sortAreas(conf().areas).filter((a) => a.active);
  return (
    <div className="cols">
      <Card flush title="Beban per PIC">
        {activePics().map((p) => { const a = areasOf(p.id); return <div className="it flex items-center justify-between gap-3 px-3.5 py-2.5 compact:px-4" key={p.id}><div className="min-w-0"><b className="clip">{p.name}</b><span className="mut">{a.length ? "Area " + a.join(", ") : "Belum ada area"}</span></div><span className="tg num">{a.reduce((s, c) => s + (cnt[c] || 0), 0)} rak</span></div>; })}
      </Card>
      <Card flush title="Penugasan area" desc="Setiap pemindahan diminta konfirmasi dan tercatat di riwayat.">
        {areas.map((a) => <div className="it flex items-center gap-3 px-3.5 py-2 compact:px-4" key={a.code}><div className="w-24 flex-none"><b className="clip">Area {a.code}</b><span className="mut">{cnt[a.code] || 0} rak</span></div><div className="min-w-0 flex-1"><OwnerSelect code={a.code} /></div></div>)}
      </Card>
    </div>
  );
}
function RackSearch() {
  const q = S.rq.trim().toUpperCase(); if (!q) return null;
  const o = conf().racks, all = allRacks(), codes = [...new Set([...Object.keys(all), ...Object.keys(o)])].filter((c) => c.includes(q)).sort(nat).slice(0, 15);
  if (!codes.length) return <div className="mut mt">Rak tidak ditemukan.</div>;
  return <div className="mt overflow-hidden rounded-lg border border-bd">{codes.map((c) => <button type="button" className="rk pick" key={c} onClick={() => run(() => editRack(c))}><span className="flex-1"><b>{c}</b> <span className="mut">Area {o[c]?.area || all[c]?.area || ""}</span>{o[c]?.off && <> <span className="tg w">Nonaktif</span></>}</span><span className="mut">Ubah ›</span></button>)}</div>;
}
export function AreaRack() {
  const cnt = rackCount(), [rq, setRq] = useDebouncedInput(S.rq, (v) => { S.rq = v; repaint(); }); /* saring setelah jeda mengetik */
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-full md:w-auto md:min-w-80">
            <label htmlFor="rq" className="mt-0!">Cari rak untuk diubah</label>
            <div className="flex"><SearchBox id="rq" placeholder="Contoh: A1-03" value={rq} onChange={setRq} /></div>
          </div>
          <div className="flex w-full gap-2 md:ml-auto md:w-auto"><Btn cls="s flex-1 px-2! whitespace-nowrap md:flex-none md:px-3.5!" onClick={() => editRack("")}>+ Tambah rak</Btn><Btn cls="flex-1 px-2! whitespace-nowrap md:flex-none md:px-3.5!" onClick={() => editArea("")}>+ Tambah area</Btn></div>
        </div>
        <div id="rl"><RackSearch /></div>
      </Card>
      <div className="cd flush">
        <Table cols="minmax(100px,1fr) 48px 60px minmax(150px,1.6fr) 76px 72px" head={["Area", ["Rak", "right"], ["Master", "right"], "PIC penanggung jawab", "Status", ""]}>
          {sortAreas(conf().areas).map((a) => (
            <div className={`tr ${a.active ? "" : "text-mut"}`} key={a.code}>
              <div><b className="clip">Area {a.code}</b><span className="mut mo">{cnt[a.code] || 0} rak{a.master ? ` · master ${a.master}` : ""}{a.active ? "" : " · Nonaktif"}</span></div>
              <span className="dk right num">{cnt[a.code] || 0}</span>
              <span className={`dk right num ${a.master && a.master !== (cnt[a.code] || 0) ? "text-wa" : "text-mut"}`}>{a.master || "–"}</span>
              <div className="sub py-1">{a.active ? <OwnerSelect code={a.code} /> : <span className="mut">–</span>}</div>
              <span className="dk"><span className={`tg ${a.active ? "ok" : "w"}`}>{a.active ? "Aktif" : "Nonaktif"}</span></span>
              <span className="end"><Btn cls="s sm w-full" data-area-edit={a.code} onClick={() => editArea(a.code)}>Ubah</Btn></span>
            </div>
          ))}
        </Table>
      </div>
    </>
  );
}

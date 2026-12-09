import { useEffect, useMemo, useState } from "react";
import { fdy } from "../lib/util.ts";
import { STAGES, ageDays, dateMs, isDone, lastStep, overdue, sortPro, stageTone } from "../domain/pro.ts";
import { PRO, countBy, dlPro, importPro, openPro, proCloud } from "../store/pro.ts";
import { warmXlsx } from "../store/files.ts";
import { repaint } from "../store/state.ts";
import { Btn, Card, Chip, ChipRow, Empty, FilterBar, Note, SearchBox, Seg, Table } from "../components/ui.tsx";
import { Icon } from "../components/icons.tsx";
import { Rekon } from "./Rekon.tsx";

const FOCUS = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pri";
const tgl = (d: string) => (d ? fdy(dateMs(d)) : "-");

export function PraRO() {
  useEffect(warmXlsx, []);
  const [view, setView] = useState("mon");
  return (
    <>
      <FilterBar label="Tampilan">
        <Seg label="Tampilan" value={view} onChange={setView} options={[["mon", "Monitoring"], ["rek", "Rekonsiliasi"]]} />
      </FilterBar>
      {view === "rek" ? <Rekon /> : <Monitoring />}
    </>
  );
}

export function Monitoring() {
  useEffect(warmXlsx, []);
  const L = PRO.list, cnt = countBy((p) => p.prog), q = PRO.q.trim().toLowerCase();
  const statuses = [...STAGES.filter((s) => cnt[s]), ...Object.keys(cnt).filter((s) => !STAGES.includes(s))];
  const od = L.filter((p) => overdue(p)).length, open = L.filter((p) => !isDone(p.prog)).length;
  const rows = useMemo(() => L.filter((p) => (!PRO.f || p.prog === PRO.f) && (!PRO.od || overdue(p)) &&
    (!q || [p.no, p.ro, p.pemohon, p.dept, p.ket, ...p.items.map((i) => i.kode + " " + i.nama)].join(" ").toLowerCase().includes(q))).sort(sortPro), [L, PRO.f, PRO.od, q]);
  return (
    <>
      <Card title="Pra RO" desc={"Impor Report Pra RO (.xls, .xlsx, .csv) dari EAM/QAD atau input manual. Impor ulang file terbaru untuk memperbarui status; perubahan status tercatat. " + (proCloud() ? "Data dibagikan ke semua admin (data bersama)." : "Data tersimpan di perangkat ini.")}
        actions={<div className="flex flex-wrap gap-2">
          <label htmlFor="pro-f" className={`btn sm m-0! w-auto! cursor-pointer ${FOCUS}`}><Icon name="up" />Import
            <input type="file" id="pro-f" accept=".xls,.xlsx,.csv" aria-label="Import Report Pra RO" className="sr-only" onChange={(e) => { importPro(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <Btn cls="s sm" icon="plus" data-act="pro-new" onClick={() => openPro("")}>Input manual</Btn>
          <Btn cls="s sm" icon="down" disabled={!L.length} aria-label="Unduh monitoring Pra RO (Excel)" onClick={dlPro}>Excel</Btn>
        </div>}>
        <div className="cd-b grid grid-cols-3 gap-2 text-center">
          <div><b className="block text-xl tabular-nums">{L.length}</b><span className="mut">Total</span></div>
          <div><b className="block text-xl tabular-nums">{open}</b><span className="mut">Berjalan</span></div>
          <div><b className={`block text-xl tabular-nums ${od ? "text-er" : ""}`}>{od}</b><span className="mut">Lewat tgl butuh</span></div>
        </div>
      </Card>
      {L.length === 0 ? <Card><Empty icon="pro" title="Belum ada Pra RO" action={<span className="mut">Pilih Import untuk memuat Report Pra RO, atau Input manual.</span>}>Data tersimpan di perangkat ini.</Empty></Card> : (
        <>
          <FilterBar label="Filter status">
            <SearchBox id="pro-q" value={PRO.q} onChange={(v) => { PRO.q = v; repaint(); }} placeholder="Cari No. Pra RO, item, pemohon…" label="Cari Pra RO" />
            <ChipRow label="Status">
              <Chip on={!PRO.f && !PRO.od} onClick={() => { PRO.f = ""; PRO.od = false; repaint(); }}>Semua {L.length}</Chip>
              {statuses.map((s) => <Chip key={s} on={PRO.f === s} onClick={() => { PRO.f = PRO.f === s ? "" : s; repaint(); }}>{s} {cnt[s]}</Chip>)}
              {od > 0 && <Chip on={PRO.od} onClick={() => { PRO.od = !PRO.od; repaint(); }}>Lewat tgl butuh {od}</Chip>}
            </ChipRow>
          </FilterBar>
          <Card flush>
            {rows.length ? (
              <Table cols="minmax(120px,1.1fr) minmax(110px,1fr) minmax(70px,.6fr) minmax(90px,.8fr) minmax(130px,1fr)" head={["No. Pra RO", "Pemohon", ["Barang", "right"], "Tgl butuh", "Status"]} label="Daftar Pra RO">
                {rows.map((p) => {
                  const late = overdue(p), ls = lastStep(p), age = ageDays(p);
                  return (
                    <div className="tr cursor-pointer" role="listitem" tabIndex={0} key={p.no} data-pro={p.no} onClick={() => openPro(p.no)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPro(p.no); } }}>
                      <span className="min-w-0"><b className="block truncate">{p.no}</b><span className="mut block truncate">{p.src || "Manual"}{p.ro ? ` · RO ${p.ro}` : ""}{p.dept ? ` · ${p.dept}` : ""}</span></span>
                      <span className="truncate sub">{p.pemohon || "-"}{!isDone(p.prog) && age != null ? <span className="mut block">{age} hari sejak dibuat</span> : null}</span>
                      <span className="end sub num">{p.items.length} item</span>
                      <span className={`sub ${late ? "text-er font-semibold" : ""}`}>{tgl(p.butuh)}{late ? <span className="block text-xs">Lewat</span> : null}</span>
                      <span className="end min-w-0"><span className={`tg ${stageTone(p.prog)}`}>{p.prog || "-"}</span>{!isDone(p.prog) && ls ? <span className="mut mt-0.5 block text-xs">{ls.k}{ls.t ? ` · ${tgl(ls.t)}` : ""}</span> : null}</span>
                    </div>
                  );
                })}
              </Table>
            ) : <div className="cd-b mut">Tidak ada Pra RO yang cocok dengan filter.</div>}
          </Card>
        </>
      )}
    </>
  );
}

import { useEffect } from "react";
import { fdt } from "../lib/util.ts";
import { entries, pname } from "../domain/derive.ts";
import { dlHist, dlWork, histList, warmXlsx } from "../store/files.ts";
import { Btn, Card, Table } from "../components/ui.tsx";
import { activity, outcome, rackName } from "./Monitor.tsx";

export function History() {
  useEffect(warmXlsx, []);
  const h = histList(), w = activity(60);
  return (
    <>
      <Card flush title="Riwayat pekerjaan SO" desc="Setiap simpan rak, pembatalan, dan Simpan SO harian tercatat dengan nama PIC dan waktunya." actions={<Btn cls="s sm" icon="down" disabled={!entries().length} aria-label="Unduh riwayat pekerjaan (Excel)" onClick={dlWork}>Excel</Btn>}>
        {w.length ? (
          <Table cols="minmax(130px,1fr) minmax(90px,1fr) minmax(90px,1fr) minmax(190px,1.6fr)" head={["Waktu", "Rak", "PIC", "Hasil"]}>
            {w.map((e) => { const [text, tone] = outcome(e); return (
              <div className="tr" key={e.id}>
                <span className="sub mut num">{fdt(e.t)}<span className="mo"> · {pname(e.pic) || e.name}</span></span>
                <b className="truncate">{rackName(e)}</b>
                <span className="dk truncate">{pname(e.pic) || e.name}</span>
                <span className="end"><span className={`tg ${tone}`}>{text}</span></span>
              </div>
            ); })}
          </Table>
        ) : <div className="cd-b mut">Belum ada.</div>}
      </Card>
      <Card flush title="Riwayat perubahan pengaturan" desc="PIC, area, rak, deadline, dan akses." actions={<Btn cls="s sm" icon="down" disabled={!h.length} aria-label="Unduh riwayat perubahan (Excel)" onClick={dlHist}>Excel</Btn>}>
        {h.length ? (
          <Table cols="140px 90px minmax(0,3fr) minmax(80px,1fr)" head={["Waktu", "Bagian", "Perubahan", "Oleh"]}>
            {h.slice(0, 80).map((x, i) => (
              <div className="tr" key={i}>
                <span className="dk mut num">{fdt(x.t)}</span>
                <span><span className="tg">{x.sec}</span></span>
                <span className="sub break-words">{x.text}</span>
                <span className="dk truncate">{x.by}</span>
                <span className="mb sub mut">{fdt(x.t)} · oleh {x.by}</span>
              </div>
            ))}
          </Table>
        ) : <div className="cd-b mut">Belum ada perubahan.</div>}
      </Card>
    </>
  );
}

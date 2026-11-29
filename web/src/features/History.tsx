import { useEffect } from "react";
import { fdt } from "../lib/util.ts";
import { entries } from "../domain/derive.ts";
import { dlHist, dlWork, histList, warmXlsx } from "../store/files.ts";
import { Btn } from "../components/ui.tsx";
import { EntryLine, activity } from "./Monitor.tsx";

export function History() {
  useEffect(warmXlsx, []);
  const h = histList(), w = activity(60);
  return (
    <>
      <div className="cd"><b>Riwayat pekerjaan SO</b><div className="mut">Setiap simpan dan pembatalan tercatat dengan nama PIC dan waktunya.</div><Btn cls="s mt" disabled={!entries().length} onClick={dlWork}>Unduh riwayat pekerjaan (Excel)</Btn>{w.length ? w.map((e) => <EntryLine key={e.id} e={e} />) : <div className="mut mt">Belum ada.</div>}</div>
      <div className="cd"><b>Riwayat perubahan pengaturan</b><div className="mut">PIC, area, rak, deadline, dan akses.</div><Btn cls="s mt" disabled={!h.length} onClick={dlHist}>Unduh riwayat perubahan (Excel)</Btn>{h.length ? h.slice(0, 80).map((x, i) => <div className="it" key={i}><div><span className="tg">{x.sec}</span> {x.text}<div className="mut">{fdt(x.t)} · oleh {x.by}</div></div></div>) : <div className="mut mt">Belum ada perubahan.</div>}</div>
    </>
  );
}

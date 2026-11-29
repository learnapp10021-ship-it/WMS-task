import { useEffect, useState } from "react";
import { fdt, r6 } from "../lib/util.ts";
import { build, type AdjFile } from "../domain/adjust.ts";
import { activePics, cycle, dq, doneList, hasDif, pname, primary, role } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { copyAdj, dlAdj, warmXlsx } from "../store/files.ts";
import { Btn, FilterBar, FilterSelect, Seg } from "../components/ui.tsx";
import { VirtualList } from "../components/VirtualList.tsx";

const PerSeg = () => <Seg label="Siklus" value={String(S.per)} onChange={(v) => { S.per = +v; emit(); }} options={[["0", "Siklus ini"], ["1", "Siklus lalu"]]} />;
/* siklus (kecuali jadwal "sekali") dan, untuk Admin/Supervisor, filter PIC dalam satu toolbar */
function ResultFilters({ withPic }: { withPic: boolean }) {
  const once = primary().freq === "sekali"; if (once && !withPic) return null;
  return <FilterBar label="Filter hasil">{!once && <PerSeg />}{withPic && <FilterSelect label="Filter PIC" value={S.hpic} onChange={(v) => { S.hpic = v; emit(); }} list={[["", "Semua PIC"], ...activePics().map((p): [string, string] => [p.id, p.name])]} />}</FilterBar>;
}

export function Diff() {
  const head = <ResultFilters withPic={role() !== "pic"} />; /* filter PIC memengaruhi daftar ini, jadi kontrolnya harus terlihat */
  const l = doneList().filter(([, e]) => hasDif(e)).sort((a, b) => dq(b[1]) - dq(a[1]));
  if (!l.length) return <>{head}<div className="cd">Belum ada rak dengan selisih.</div></>;
  return (
    <>
      {head}
      <div className="mut mb-2">{l.length} rak dengan selisih (terbesar di atas)</div>
      <VirtualList items={l} keyOf={([c]) => c} est={150} row={([c, e]) => (
        <div className="cd">
          <div className="r"><b>{c}</b><span className="tg f0">{e.type === "item" ? "Item" : "Stock"}</span></div><div className="mut">{pname(e.pic) || e.name} · {fdt(e.t)}</div>
          {e.rows.filter((x) => x.act !== x.sys || x.x).map((x, i) => <div className="mt" key={i}><b>{x.name}</b>{x.x ? <> <span className="tg">baru</span></> : null}<div className="mut">{x.sku} · sistem {+x.sys} → aktual <b>{+x.act}</b> ({x.act - x.sys > 0 ? "+" : ""}{r6(x.act - x.sys)})</div></div>)}
        </div>
      )} />
    </>
  );
}
export function Results() {
  const [copy, setCopy] = useState("");
  useEffect(warmXlsx, []);
  const b = build(), per = cycle(S.per);
  const head = <ResultFilters withPic={role() !== "pic"} />;
  if (!b.cs && !b.ci) return <>{head}<div className="cd">Belum ada rak yang selesai SO pada siklus ini.</div></>;
  const card = (k: AdjFile, t: string, n: number, cl: string) => (
    <div className="cd"><Btn cls={cl} disabled={!n} data-dl={k} onClick={() => dlAdj(k)}>Unduh {t}</Btn><div className="r mt"><span className="mut">{n} baris</span><Btn cls="s sm f0" disabled={!n} data-copy={k} onClick={async () => { const tx = await copyAdj(k); if (tx !== null) { setCopy(tx); setTimeout(() => (document.getElementById("cp") as HTMLTextAreaElement | null)?.select(), 0); } }}>Salin</Btn></div></div>
  );
  return (
    <>
      {head}
      <div className="cd"><b>{b.cs + b.ci} rak selesai SO</b><div className="mut">Sejak {fdt(per.start)} · {b.cs} rak koreksi Stock · {b.ci} rak koreksi Item</div></div>
      {card("st", "Adjustment Stock", b.st.length, "")}
      <div className="al">Adjustment Item: upload <b>file 1 (NOL)</b> dulu sampai selesai, baru upload <b>file 2 (AKTUAL)</b>.</div>
      {card("n0", "Adjustment Item 1 · NOL-kan", b.n0.length, "")}
      {card("n1", "Adjustment Item 2 · Aktual", b.n1.length, "o")}
      {copy && <textarea id="cp" readOnly value={copy} aria-label="Isi untuk disalin" />}
    </>
  );
}

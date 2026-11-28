import { useState } from "react";
import { fdt } from "../lib/util.ts";
import { build, type AdjFile } from "../domain/adjust.ts";
import { activePics, cycle, dq, doneList, hasDif, pname, primary, role } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { copyAdj, dlAdj } from "../store/files.ts";
import { Btn, Chip } from "../components/ui.tsx";

const set = (f: () => void) => () => { f(); emit(); };
const PerChips = () => (primary().freq === "sekali" ? null : <div className="chips"><Chip on={!S.per} onClick={set(() => (S.per = 0))}>Siklus ini</Chip><Chip on={S.per === 1} onClick={set(() => (S.per = 1))}>Siklus lalu</Chip></div>);

export function Diff() {
  const l = doneList().filter(([, e]) => hasDif(e)).sort((a, b) => dq(b[1]) - dq(a[1]));
  if (!l.length) return <><PerChips /><div className="cd">Belum ada rak dengan selisih.</div></>;
  return (
    <>
      <PerChips />
      <div className="mut mb-2">{l.length} rak dengan selisih (terbesar di atas)</div>
      {l.slice(0, 80).map(([c, e]) => (
        <div className="cd" key={c}>
          <div className="r"><b>{c}</b><span className="tg f0">{e.type === "item" ? "Item" : "Stock"}</span></div><div className="mut">{pname(e.pic) || e.name} · {fdt(e.t)}</div>
          {e.rows.filter((x) => x.act !== x.sys || x.x).map((x, i) => <div className="mt" key={i}><b>{x.name}</b>{x.x ? <> <span className="tg">baru</span></> : null}<div className="mut">{x.sku} · sistem {+x.sys} → aktual <b>{+x.act}</b> ({x.act - x.sys > 0 ? "+" : ""}{x.act - x.sys})</div></div>)}
        </div>
      ))}
    </>
  );
}
export function Results() {
  const [copy, setCopy] = useState("");
  const b = build(), per = cycle(S.per);
  const head = <><PerChips />{role() !== "pic" && <div className="chips"><Chip on={!S.hpic} onClick={set(() => (S.hpic = ""))}>Semua PIC</Chip>{activePics().map((p) => <Chip key={p.id} on={S.hpic === p.id} onClick={set(() => (S.hpic = p.id))}>{p.name}</Chip>)}</div>}</>;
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

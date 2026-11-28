import { curDone, mine, visibleAreas } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { openRack } from "../store/rack.ts";
import { Chip, run } from "../components/ui.tsx";

export const signalClass = (s: string) => (/merah/i.test(s) ? "od" : /kuning/i.test(s) ? "w" : "ok");
export function Racks() {
  const set = (f: () => void) => () => { f(); emit(); };
  const q = S.q.toLowerCase(), done = curDone();
  let rs = mine(S.area).filter(([c, r]) => !q || c.toLowerCase().includes(q) || r.items.some((i) => (i.s + " " + i.n).toLowerCase().includes(q)));
  if (S.pend) rs = rs.filter(([c]) => !done[c]);
  return (
    <>
      <div className="cd">
        <div className="chips"><Chip on={!S.area} onClick={set(() => (S.area = ""))}>Semua</Chip>{visibleAreas().map((a) => <Chip key={a} on={S.area === a} onClick={set(() => (S.area = a))}>{a}</Chip>)}</div>
        <input id="q" type="text" placeholder="Cari rak, kode item, atau nama" value={S.q} aria-label="Cari rak" onChange={(e) => { S.q = e.target.value; emit(); }} />
        <div className="chips mt mb-0!"><Chip on={S.pend} onClick={set(() => (S.pend = true))}>Belum SO</Chip><Chip on={!S.pend} onClick={set(() => (S.pend = false))}>Semua</Chip></div>
      </div>
      <div id="ls">
        {rs.length ? <div className="mut mb-1.5">{rs.length} rak</div> : <div className="cd">{mine().length ? "Tidak ada rak yang cocok, atau semua sudah SO." : "Belum ada data rak untuk areamu."}</div>}
        {rs.slice(0, 120).map(([c, r]) => {
          const f = r.items[0];
          return (
            <button type="button" className="rk" key={c} data-rack={c} onClick={() => run(() => openRack(c))}>
              <span className={`ic ${done[c] ? "ok" : ""}`}>{done[c] ? "✓" : r.area}</span>
              <span className="min-w-0 flex-1"><b>{c}</b> {f?.sg ? <span className={`tg ${signalClass(f.sg)}`}>{f.sg}</span> : null}<br /><span className="mut">{f ? `${f.n} · ${r.items.reduce((s, i) => s + (+i.q || 0), 0)} pcs${r.items.length > 1 ? ` · ${r.items.length} item` : ""}` : "Rak tanpa data item"}</span></span>
              <span className="mut" aria-hidden="true">›</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

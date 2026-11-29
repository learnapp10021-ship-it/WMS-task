import { curDone, mine, visibleAreas } from "../domain/derive.ts";
import { S, repaint } from "../store/state.ts";
import { openRack } from "../store/rack.ts";
import { Chip, ChipRow, Empty, FilterBar, SearchBox, Seg, Table, run } from "../components/ui.tsx";

export const signalClass = (s: string) => (/merah/i.test(s) ? "od" : /kuning/i.test(s) ? "w" : "ok");
const MAX = 120;
export function Racks() {
  const set = (f: () => void) => () => { f(); repaint(); };
  const q = S.q.toLowerCase(), done = curDone();
  let rs = mine(S.area).filter(([c, r]) => !q || c.toLowerCase().includes(q) || r.items.some((i) => (i.s + " " + i.n).toLowerCase().includes(q)));
  if (S.pend) rs = rs.filter(([c]) => !done[c]);
  return (
    <>
      <FilterBar>
        <ChipRow label="Filter area"><Chip on={!S.area} onClick={set(() => (S.area = ""))}>Semua</Chip>{visibleAreas().map((a) => <Chip key={a} on={S.area === a} onClick={set(() => (S.area = a))}>{a}</Chip>)}</ChipRow>
        <SearchBox id="q" placeholder="Cari rak, kode item, atau nama" label="Cari rak" value={S.q} onChange={(v) => { S.q = v; repaint(); }} />
        <Seg label="Status SO" value={S.pend ? "pend" : "all"} options={[["pend", "Belum SO"], ["all", "Semua"]]} onChange={(v) => { S.pend = v === "pend"; repaint(); }} />
      </FilterBar>
      <div id="ls">
        {rs.length ? (
          <>
            <div className="mut mb-1.5">{rs.length} rak{rs.length > MAX ? ` · menampilkan ${MAX} pertama, persempit dengan filter` : ""}</div>
            <div className="cd flush">
              <Table cols="minmax(150px,1fr) minmax(0,2fr) 64px 80px 96px" head={["Rak", "Item utama", ["Item", "right"], ["Qty sistem", "right"], "Sinyal"]}>
                {rs.slice(0, MAX).map(([c, r]) => {
                  const f = r.items[0], qty = r.items.reduce((s, i) => s + (+i.q || 0), 0);
                  return (
                    <button type="button" className="rk tr" key={c} data-rack={c} onClick={() => run(() => openRack(c))}>
                      <span className="flex items-center gap-2.5"><span className={`ic ${done[c] ? "ok" : ""}`} title={done[c] ? "Sudah SO" : `Area ${r.area}`}>{done[c] ? "✓" : r.area}</span><b className="truncate">{c}</b></span>
                      <span className="sub mut truncate">{f ? <>{f.n}<span className="mo"> · {qty} pcs{r.items.length > 1 ? ` · ${r.items.length} item` : ""}</span></> : "Rak tanpa data item"}</span>
                      <span className="dk right num">{r.items.length}</span>
                      <span className="dk right num">{qty.toLocaleString("id-ID")}</span>
                      <span className="end">{f?.sg ? <span className={`tg ${signalClass(f.sg)}`}>{f.sg}</span> : <span className="mut" aria-hidden="true"><span className="mo">›</span><span className="hidden @min-[640px]:inline">–</span></span>}</span>
                    </button>
                  );
                })}
              </Table>
            </div>
          </>
        ) : <div className="cd"><Empty icon="rak" title={mine().length ? "Tidak ada rak yang cocok, atau semua sudah SO." : "Belum ada data rak untuk areamu."} /></div>}
      </div>
    </>
  );
}

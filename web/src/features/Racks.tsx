import { curDone, mine, visibleAreas } from "../domain/derive.ts";
import { r6 } from "../lib/util.ts";
import type { Item } from "../lib/types.ts";
import { useDebouncedInput } from "../lib/hooks.ts";
import { VirtualList } from "../components/VirtualList.tsx";
import { S, repaint } from "../store/state.ts";
import { openRack } from "../store/rack.ts";
import { Chip, ChipRow, Empty, FilterBar, SearchBox, Seg, Table, run } from "../components/ui.tsx";

export const signalClass = (s: string) => (/merah/i.test(s) ? "od" : /kuning/i.test(s) ? "w" : "ok");
/* teks pencarian per rak (huruf kecil) dibuat sekali per daftar item; ikut hilang otomatis saat data rak diganti */
const IDX = new WeakMap<Item[], string>();
const hay = (c: string, items: Item[]) => { let s = IDX.get(items); if (s === undefined) { s = items.map((i) => i.s + " " + i.n).join("\n").toLowerCase(); IDX.set(items, s); } return c.toLowerCase() + "\n" + s; };
export function Racks() {
  const set = (f: () => void) => () => { f(); repaint(); };
  const [qv, setQv] = useDebouncedInput(S.q, (v) => { S.q = v; repaint(); });
  const q = S.q.toLowerCase(), done = curDone();
  let rs = mine(S.area).filter(([c, r]) => !q || hay(c, r.items).includes(q));
  if (S.pend) rs = rs.filter(([c]) => !done[c]);
  return (
    <>
      <FilterBar>
        <ChipRow label="Filter area"><Chip on={!S.area} onClick={set(() => (S.area = ""))}>Semua</Chip>{visibleAreas().map((a) => <Chip key={a} on={S.area === a} onClick={set(() => (S.area = a))}>{a}</Chip>)}</ChipRow>
        <SearchBox id="q" placeholder="Cari rak, kode item, atau nama" label="Cari rak" value={qv} onChange={setQv} />
        <Seg label="Status SO" value={S.pend ? "pend" : "all"} options={[["pend", "Belum SO"], ["all", "Semua"]]} onChange={(v) => { S.pend = v === "pend"; repaint(); }} />
      </FilterBar>
      <div id="ls">
        {rs.length ? (
          <>
            <div className="mut mb-1.5">{rs.length} rak</div>
            <div className="cd flush">
              <Table cols="minmax(130px,1fr) minmax(0,2fr) 48px 116px 88px" head={["Rak", "Item utama", ["Item", "right"], ["Qty sistem", "right"], "Sinyal"]}>
                {/* daftar virtual: semua rak terjangkau tanpa merender ribuan baris */}
                <VirtualList items={rs} keyOf={([c]) => c} est={52} row={([c, r]) => {
                  const f = r.items[0], qty = r6(r.items.reduce((s, i) => s + (+i.q || 0), 0));
                  return (
                    <button type="button" className="rk tr" data-rack={c} onClick={() => run(() => openRack(c))}>
                      <span className="flex items-center gap-2.5"><span className={`ic ${done[c] ? "ok" : ""}`} title={done[c] ? "Sudah SO" : `Area ${r.area}`}>{done[c] ? "✓" : r.area}</span><b className="truncate">{c}</b></span>
                      <span className="sub mut truncate">{f ? <>{f.n}<span className="mo"> · {qty} pcs{r.items.length > 1 ? ` · ${r.items.length} item` : ""}</span></> : "Rak tanpa data item"}</span>
                      <span className="dk right num">{r.items.length}</span>
                      <span className="dk right num">{qty.toLocaleString("id-ID")}</span>
                      <span className="end">{f?.sg ? <span className={`tg ${signalClass(f.sg)}`}>{f.sg}</span> : <span className="mut" aria-hidden="true"><span className="mo">›</span><span className="hidden @min-[640px]:inline">–</span></span>}</span>
                    </button>
                  );
                }} />
              </Table>
            </div>
          </>
        ) : <div className="cd"><Empty icon="rak" title={mine().length ? "Tidak ada rak yang cocok, atau semua sudah SO." : "Belum ada data rak untuk areamu."} /></div>}
      </div>
    </>
  );
}

import { curDone, mine, visibleAreas } from "../domain/derive.ts";
import type { Item } from "../lib/types.ts";
import { r6 } from "../lib/util.ts";
import { useDebouncedInput } from "../lib/hooks.ts";
import { VirtualList } from "../components/VirtualList.tsx";
import { S, emit } from "../store/state.ts";
import { openRack } from "../store/rack.ts";
import { Chip, ChipRow, FilterBar, SearchBox, Seg, run } from "../components/ui.tsx";

export const signalClass = (s: string) => (/merah/i.test(s) ? "od" : /kuning/i.test(s) ? "w" : "ok");
/* teks pencarian per rak (huruf kecil) dibuat sekali per daftar item; ikut hilang otomatis saat data rak diganti */
const IDX = new WeakMap<Item[], string>();
const hay = (c: string, items: Item[]) => { let s = IDX.get(items); if (s === undefined) { s = items.map((i) => i.s + " " + i.n).join("\n").toLowerCase(); IDX.set(items, s); } return c.toLowerCase() + "\n" + s; };
export function Racks() {
  const set = (f: () => void) => () => { f(); emit(); };
  const [qv, setQv] = useDebouncedInput(S.q, (v) => { S.q = v; emit(); });
  const q = S.q.toLowerCase(), done = curDone();
  let rs = mine(S.area).filter(([c, r]) => !q || hay(c, r.items).includes(q));
  if (S.pend) rs = rs.filter(([c]) => !done[c]);
  return (
    <>
      <FilterBar>
        <ChipRow label="Filter area"><Chip on={!S.area} onClick={set(() => (S.area = ""))}>Semua</Chip>{visibleAreas().map((a) => <Chip key={a} on={S.area === a} onClick={set(() => (S.area = a))}>{a}</Chip>)}</ChipRow>
        <SearchBox id="q" placeholder="Cari rak, kode item, atau nama" label="Cari rak" value={qv} onChange={setQv} />
        <Seg label="Status SO" value={S.pend ? "pend" : "all"} options={[["pend", "Belum SO"], ["all", "Semua"]]} onChange={(v) => { S.pend = v === "pend"; emit(); }} />
      </FilterBar>
      <div id="ls">
        {rs.length ? <div className="mut mb-1.5">{rs.length} rak</div> : <div className="cd">{mine().length ? "Tidak ada rak yang cocok, atau semua sudah SO." : "Belum ada data rak untuk areamu."}</div>}
        <VirtualList items={rs} keyOf={([c]) => c} row={([c, r]) => {
          const f = r.items[0];
          return (
            <button type="button" className="rk" data-rack={c} onClick={() => run(() => openRack(c))}>
              <span className={`ic ${done[c] ? "ok" : ""}`}>{done[c] ? "✓" : r.area}</span>
              <span className="min-w-0 flex-1"><b>{c}</b> {f?.sg ? <span className={`tg ${signalClass(f.sg)}`}>{f.sg}</span> : null}<br /><span className="mut">{f ? `${f.n} · ${r6(r.items.reduce((s, i) => s + (+i.q || 0), 0))} pcs${r.items.length > 1 ? ` · ${r.items.length} item` : ""}` : "Rak tanpa data item"}</span></span>
              <span className="mut" aria-hidden="true">›</span>
            </button>
          );
        }} />
      </div>
    </>
  );
}

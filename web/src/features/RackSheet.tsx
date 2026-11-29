import { allRacks, curDone, mine } from "../domain/derive.ts";
import type { Sheet } from "../store/state.ts";
import { addItem, finishRack, same, setType, setVal, step, undoRack } from "../store/rack.ts";
import { Btn, Chip } from "../components/ui.tsx";
import { SheetHead } from "../components/Shell.tsx";

export function RackSheet({ sh }: { sh: Extract<Sheet, { kind: "rack" }> }) {
  const { c, items, val, type, was } = sh, r = allRacks()[c] || { area: "", status: "", items: [] }, done = curDone(), rem = mine().filter(([x]) => !done[x]).length;
  const bk = items.some((i) => i.bs || i.bm), empty = !items.length;
  return (
    <>
      <SheetHead title={`Rak ${c}`} sub={[`Area ${r.area}`, r.status || "", `sisa ${rem} rak`].filter(Boolean).join(" · ")} />
      <Btn cls="o my-2 min-h-16! text-[19px]" data-act="allok" onClick={() => finishRack(true)}>{empty ? "Rak kosong, selesai" : "Semua Sesuai (langsung selesai)"}</Btn>
      {bk && <div className="al">Ada booking susun/muat di rak ini. Pastikan barang yang dibooking ikut dihitung.</div>}
      {!empty && <>
        <div className="mut">Kalau ada yang beda, ubah angkanya. Ketuk ✓ kalau jumlahnya sama dengan sistem.</div>
        <div className="cd mt px-3.5! py-0.5!">
          {items.map((i, n) => (
            <div className="it" key={n}>
              <div><b>{i.n}</b>{i.x ? <> <span className="tg">baru</span></> : null}<div className="mut">{i.s} · Sistem: <b>{+i.q || 0}</b>{i.ag != null && !i.x ? ` · Aging ${i.ag} hari` : ""}</div></div>
              <div className="ct">
                <Btn cls="s" onClick={() => step(n, -1)} aria-label="Kurangi">−</Btn>
                <input type="number" inputMode={Number.isInteger(+i.q || 0) ? "numeric" : "decimal"} step={Number.isInteger(+i.q || 0) ? 1 : "any"} min="0" id={`a${n}`} value={val[n] ?? ""} placeholder={String(+i.q || 0)} aria-label={`Jumlah ${i.n}`} onChange={(e) => setVal(n, e.target.value)} />
                <Btn cls="s" onClick={() => step(n, 1)} aria-label="Tambah">+</Btn>
                <Btn cls="o" onClick={() => same(n)} aria-label="Samakan dengan sistem">✓</Btn>
              </div>
            </div>
          ))}
        </div>
      </>}
      <Btn cls="s mt" onClick={addItem}>+ Barang lain (beda dengan sistem)</Btn>
      <h2>Cara koreksi (kalau ada selisih)</h2>
      <div className="chips"><Chip on={type === "stock"} onClick={() => setType("stock")}>Selisih saja (Stock)</Chip><Chip on={type === "item"} onClick={() => setType("item")}>Hitung ulang dari nol (Item)</Chip></div>
      <div className="mut mb-2.5">{type === "stock" ? "Hanya selisih qty yang dikoreksi. Dipakai kalau barangnya benar tapi jumlahnya beda." : "Barang di sistem dinolkan dulu (file 1), lalu barang aktual diinput (file 2). Dipakai kalau barang di rak tidak sesuai."}</div>
      <Btn cls="o" data-act="saveRack" onClick={() => finishRack(false)}>Simpan hasil rak ini</Btn>
      {was && <Btn cls="dg mt" data-act="undo" onClick={undoRack}>Batalkan SO rak ini</Btn>}
    </>
  );
}

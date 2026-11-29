import { allRacks, curDone, mine } from "../domain/derive.ts";
import type { Sheet } from "../store/state.ts";
import { addItem, finishRack, removeItem, restoreItem, same, setType, setVal, step, undoRack } from "../store/rack.ts";
import { Btn, Chip } from "../components/ui.tsx";
import { SheetHead } from "../components/Shell.tsx";

export function RackSheet({ sh }: { sh: Extract<Sheet, { kind: "rack" }> }) {
  const { c, items, val, type, was, gone } = sh, r = allRacks()[c] || { area: "", status: "", items: [] }, done = curDone(), rem = mine().filter(([x]) => !done[x]).length;
  const bk = items.some((i) => i.bs || i.bm), empty = !items.length, swapped = items.some((i) => i.x);
  const hidden = items.map((i, n) => ({ i, n })).filter(({ n }) => gone[n]);
  return (
    <>
      <SheetHead title={`Rak ${c}`} sub={[`Area ${r.area}`, r.status || "", `sisa ${rem} rak`].filter(Boolean).join(" · ")} />
      {/* disembunyikan bila ada barang lain: "semua sesuai" akan membuang isian tersebut */}
      {!swapped && <Btn cls="o sm w-full! my-2" data-act="allok" onClick={() => finishRack(true)}>{empty ? "Rak kosong, selesai" : "✓ Semua Sesuai (langsung selesai)"}</Btn>}
      {bk && <div className="al">Ada booking susun/muat di rak ini. Pastikan barang yang dibooking ikut dihitung.</div>}
      {!empty && <>
        <div className="mut">{swapped ? "Isi jumlah barang yang ada di rak." : "Kalau ada yang beda, ubah angkanya. Ketuk ✓ kalau jumlahnya sama dengan sistem."}</div>
        <div className="cd mt px-3.5! py-0.5!">
          {items.map((i, n) => gone[n] ? null : (
            <div className="it" key={n}>
              <div>
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><b>{i.n}</b>{i.x ? <> <span className="tg">baru</span></> : null}</div>{i.x ? <Btn cls="s sm flex-none text-er!" data-remove={n} aria-label={`Hapus ${i.n}`} onClick={() => removeItem(n)}>Hapus</Btn> : null}</div>
                <div className="mut">{i.s} · Sistem: <b>{+i.q || 0}</b>{i.ag != null && !i.x ? ` · Aging ${i.ag} hari` : ""}</div>
              </div>
              <div className="ct">
                <Btn cls="s" onClick={() => step(n, -1)} aria-label="Kurangi">−</Btn>
                <input type="number" inputMode="numeric" min="0" id={`a${n}`} value={val[n] ?? ""} placeholder={String(+i.q || 0)} aria-label={`Jumlah ${i.n}`} onChange={(e) => setVal(n, e.target.value)} />
                <Btn cls="s" onClick={() => step(n, 1)} aria-label="Tambah">+</Btn>
                <Btn cls="o" onClick={() => same(n)} aria-label="Samakan dengan sistem">✓</Btn>
              </div>
            </div>
          ))}
        </div>
      </>}
      {hidden.length > 0 && <div className="cd px-3.5! py-1.5!" id="gone">
        <div className="mut pt-1.5">Stok WMS yang tidak ada di rak (otomatis, acuan adjustment minus)</div>
        {hidden.map(({ i, n }) => (
          <div className="border-b border-bd py-2.5 last:border-b-0" key={n} data-gone={n}>
            <div className="text-sm font-semibold">{i.n}</div>
            <div className="flex items-center justify-between gap-2">
              <div className="mut min-w-0">{i.s}<br />Stok WMS {+i.q || 0} → <b className="text-er">{+i.q ? `−${+i.q}` : 0}</b></div>
              <Btn cls="s sm flex-none" onClick={() => restoreItem(n)}>Masih ada</Btn>
            </div>
          </div>
        ))}
      </div>}
      <Btn cls="s mt" onClick={addItem}>+ Barang lain (beda dengan sistem)</Btn>
      <h2>Cara koreksi (kalau ada selisih)</h2>
      {swapped ? <div className="al in">Ada barang beda, jadi otomatis <b>Hitung ulang (Item)</b>: barang WMS yang tidak ada dikeluarkan (Tahap 1), lalu stok disesuaikan sesuai fisik (Tahap 2).</div> : <>
        <div className="chips"><Chip on={type === "stock"} onClick={() => setType("stock")}>Selisih saja (Stock)</Chip><Chip on={type === "item"} onClick={() => setType("item")}>Hitung ulang dari nol (Item)</Chip></div>
        <div className="mut mb-2.5">{type === "stock" ? "Hanya selisih qty yang disesuaikan (Tahap 2). Dipakai kalau barangnya benar tapi jumlahnya beda." : "Item WMS yang salah dikeluarkan dulu (Tahap 1), lalu stok disesuaikan − / + sesuai fisik (Tahap 2), termasuk item aktual yang baru. Item yang sudah sesuai tidak disentuh."}</div>
      </>}
      <Btn cls="o" data-act="saveRack" onClick={() => finishRack(false)}>Simpan hasil rak ini</Btn>
      {was && <Btn cls="dg mt" data-act="undo" onClick={undoRack}>Batalkan SO rak ini</Btn>}
    </>
  );
}

/* Panel isi rak. Dibuat ringkas untuk HP; area ketuk tetap minimal 44px, tombol Simpan menempel di bawah. */
import { allRacks, curDone, mine } from "../domain/derive.ts";
import type { Sheet } from "../store/state.ts";
import { addItem, finishRack, removeItem, restoreItem, same, setType, setVal, step, undoRack } from "../store/rack.ts";
import { Btn, Seg, run } from "../components/ui.tsx";
import { SheetHead } from "../components/Shell.tsx";

export function RackSheet({ sh }: { sh: Extract<Sheet, { kind: "rack" }> }) {
  const { c, items, val, type, was, gone } = sh, r = allRacks()[c] || { area: "", status: "", items: [] }, done = curDone(), rem = mine().filter(([x]) => !done[x]).length;
  const bk = items.some((i) => i.bs || i.bm), empty = !items.length, swapped = items.some((i) => i.x);
  const hidden = items.map((i, n) => ({ i, n })).filter(({ n }) => gone[n]);
  return (
    <>
      <SheetHead title={`Rak ${c}`} sub={[`Area ${r.area}`, r.status || "", `sisa ${rem} rak`].filter(Boolean).join(" · ")} />
      {/* disembunyikan bila ada barang lain: "semua sesuai" akan membuang isian tersebut */}
      {!swapped && <Btn cls="o sm w-full! mb-2" data-act="allok" onClick={() => finishRack(true)}>{empty ? "Rak kosong, selesai" : "✓ Semua Sesuai (langsung selesai)"}</Btn>}
      {bk && <div className="al mb-2! py-1.5! text-sm!">Ada booking susun/muat. Barang yang dibooking ikut dihitung.</div>}
      {!empty && <>
        <div className="mb-1 text-xs text-mut">{swapped ? "Isi jumlah barang yang ada di rak." : "Jumlah beda? Ubah angkanya. Sama? Ketuk ✓"}</div>
        <div className="cd mb-2! px-3! py-0!">
          {items.map((i, n) => gone[n] ? null : (
            <div className="border-b border-bd py-2 last:border-b-0" key={n}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 leading-snug">
                  <b className="text-sm">{i.n}</b>{i.x ? <> <span className="tg text-[11px]!">baru</span></> : null}
                  <div className="text-xs text-mut">{i.s} · Sistem <b className="text-tx">{+i.q || 0}</b>{i.ag != null && !i.x ? ` · Aging ${i.ag} hari` : ""}</div>
                </div>
                {i.x ? <button type="button" className="-mt-1.5 -mr-1.5 min-h-11 flex-none cursor-pointer rounded-lg px-2 text-sm font-semibold text-er" data-remove={n} aria-label={`Hapus ${i.n}`} onClick={() => run(() => removeItem(n))}>Hapus</button> : null}
              </div>
              <div className="ct mt-1.5">
                <Btn cls="s" onClick={() => step(n, -1)} aria-label="Kurangi">−</Btn>
                <input type="number" inputMode="numeric" min="0" id={`a${n}`} value={val[n] ?? ""} placeholder={String(+i.q || 0)} aria-label={`Jumlah ${i.n}`} onChange={(e) => setVal(n, e.target.value)} />
                <Btn cls="s" onClick={() => step(n, 1)} aria-label="Tambah">+</Btn>
                <Btn cls="o" onClick={() => same(n)} aria-label="Samakan dengan sistem">✓</Btn>
              </div>
            </div>
          ))}
        </div>
      </>}
      {hidden.length > 0 && <div className="cd mb-2! px-3! pt-2! pb-0!" id="gone">
        <div className="text-xs font-semibold text-mut">Tidak ada di rak · otomatis keluar</div>
        {hidden.map(({ i, n }) => (
          <div className="flex items-center gap-2 border-b border-bd py-1.5 last:border-b-0" key={n} data-gone={n}>
            <div className="min-w-0 flex-1 leading-snug">
              <div className="text-[13px]">{i.n}</div>
              <div className="text-xs text-mut">{i.s} · WMS {+i.q || 0} → <b className="text-sm text-er">{+i.q ? `−${+i.q}` : 0}</b></div>
            </div>
            <button type="button" className="min-h-11 flex-none cursor-pointer rounded-lg border border-bd bg-cd px-2.5 text-[13px] font-semibold" onClick={() => run(() => restoreItem(n))}>Masih ada</button>
          </div>
        ))}
      </div>}
      <Btn cls="s sm w-full!" onClick={addItem}>+ Barang lain (beda dengan sistem)</Btn>
      {swapped ? <div className="al in mt-2 mb-0! py-2! text-sm!">Koreksi otomatis <b>Item</b>: Tahap 1 keluarkan, Tahap 2 sesuaikan fisik.</div> : <>
        <div className="mt-3 mb-1 text-xs font-semibold text-mut">Cara koreksi kalau ada selisih</div>
        <div className="flex"><Seg label="Cara koreksi" value={type} onChange={(v) => setType(v as "stock" | "item")} options={[["stock", "Selisih (Stock)"], ["item", "Hitung ulang (Item)"]]} /></div>
        <div className="mt-1 text-xs text-mut">{type === "stock" ? "Barang benar, jumlah beda: hanya selisihnya disesuaikan." : "Barang WMS yang salah dikeluarkan dulu, lalu stok disesuaikan sesuai fisik."}</div>
      </>}
      {was && <Btn cls="dg sm w-full! mt-3" data-act="undo" onClick={undoRack}>Batalkan SO rak ini</Btn>}
      {/* menempel di tepi bawah panel: tidak perlu scroll untuk menyimpan */}
      <div className="sticky -bottom-4 z-1 -mx-4 mt-3 -mb-4 border-t border-bd bg-bg px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))]">
        <Btn cls="o min-h-12!" data-act="saveRack" onClick={() => finishRack(false)}>Simpan hasil rak ini</Btn>
      </div>
    </>
  );
}

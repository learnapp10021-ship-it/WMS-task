import { allRacks, curDone, mine } from "../domain/derive.ts";
import type { Sheet } from "../store/state.ts";
import { addItem, finishRack, same, setType, setVal, step, undoRack } from "../store/rack.ts";
import { Btn, Chip, Note } from "../components/ui.tsx";
import { Icon } from "../components/icons.tsx";
import { SheetHead } from "../components/Shell.tsx";

/* Enter pada isian jumlah: pindah ke barang berikutnya */
const nextQty = (n: number) => (e: any) => {
  if (e.key !== "Enter") return; e.preventDefault();
  const el = document.getElementById("a" + (n + 1)) as HTMLInputElement | null;
  if (el) { el.focus(); el.select(); } else (e.target as HTMLInputElement).blur();
};
/* selisih langsung terlihat saat mengisi; hanya tampilan, perhitungan tetap saat disimpan */
function Diff({ v, q }: { v: string | number | undefined; q: number }) {
  const s = String(v ?? ""); if (s === "" || isNaN(+s)) return null;
  const d = +s - q;
  return <span className={`tg num ${d ? "w" : "ok"}`}>{d ? `Selisih ${d > 0 ? "+" : "−"}${Math.abs(d)}` : "Sesuai"}</span>;
}
export function RackSheet({ sh }: { sh: Extract<Sheet, { kind: "rack" }> }) {
  const { c, items, val, type, was } = sh, r = allRacks()[c] || { area: "", status: "", items: [] }, done = curDone(), rem = mine().filter(([x]) => !done[x]).length;
  const bk = items.some((i) => i.bs || i.bm), empty = !items.length;
  return (
    <>
      <SheetHead title={`Rak ${c}`} sub={[`Area ${r.area}`, r.status || "", `sisa ${rem} rak`].filter(Boolean).join(" · ")} />
      <div className="sb">
        <Btn cls="o lg block my-3" icon="check" data-act="allok" onClick={() => finishRack(true)}>{empty ? "Rak kosong, selesai" : "Semua Sesuai (langsung selesai)"}</Btn>
        {bk && <Note>Ada booking susun/muat di rak ini. Pastikan barang yang dibooking ikut dihitung.</Note>}
        {!empty && <>
          <div className="mut mb-2">Kalau ada yang beda, ubah angkanya. Ketuk ✓ kalau jumlahnya sama dengan sistem.</div>
          <div className="rounded-lg border border-bd">
            {items.map((i, n) => {
              const q = +i.q || 0, eq = String(val[n] ?? "") !== "" && +val[n] === q;
              return (
                <div className="it flex flex-wrap items-center gap-x-3 gap-y-2 p-3" key={n}>
                  <div className="min-w-44 flex-1">
                    <b className="leading-snug">{i.n}</b>{i.x ? <> <span className="tg ip">baru</span></> : null}
                    <div className="mut">{i.s} · Sistem: <b className="text-tx">{q}</b>{i.ag != null && !i.x ? ` · Aging ${i.ag} hari` : ""}</div>
                    <div className="mt-1 empty:hidden"><Diff v={val[n]} q={q} /></div>
                  </div>
                  <div className="qty w-full sm:w-auto">
                    <Btn cls="s icon" onClick={() => step(n, -1)} aria-label="Kurangi"><Icon name="minus" /></Btn>
                    <input type="number" inputMode="numeric" min="0" enterKeyHint="next" id={`a${n}`} value={val[n] ?? ""} placeholder={String(q)} aria-label={`Jumlah ${i.n}`} onKeyDown={nextQty(n)} onChange={(e) => setVal(n, e.target.value)} />
                    <Btn cls="s icon" onClick={() => step(n, 1)} aria-label="Tambah"><Icon name="plus" /></Btn>
                    <Btn cls={`icon ml-1 ${eq ? "o" : "s text-ok!"}`} onClick={() => same(n)} aria-label="Samakan dengan sistem" title="Samakan dengan sistem"><Icon name="check" className="size-4.5 stroke-[2.25]!" /></Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </>}
        <Btn cls="s block mt" onClick={addItem}>+ Barang lain (beda dengan sistem)</Btn>
        <h2>Cara koreksi (kalau ada selisih)</h2>
        <div className="chips" role="group" aria-label="Cara koreksi"><Chip cls="opt" on={type === "stock"} onClick={() => setType("stock")}>Selisih saja (Stock)</Chip><Chip cls="opt" on={type === "item"} onClick={() => setType("item")}>Hitung ulang dari nol (Item)</Chip></div>
        <div className="mut">{type === "stock" ? "Hanya selisih qty yang dikoreksi. Dipakai kalau barangnya benar tapi jumlahnya beda." : "Stok sistem diminus sampai 0 (file 1), lalu jumlah yang kamu isi masuk sebagai aktual (file 2). Dipakai kalau barang di rak tidak sesuai."}</div>
      </div>
      <div className="sf">
        <Btn cls="lg" data-act="saveRack" onClick={() => finishRack(false)}>Simpan hasil rak ini</Btn>
        {was && <Btn cls="dg lg order-first flex-none!" data-act="undo" onClick={undoRack}>Batalkan SO rak ini</Btn>}
      </div>
    </>
  );
}

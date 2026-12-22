import { useState } from "react";
import { fdt, r6 } from "../lib/util.ts";
import { build, type AdjFile } from "../domain/adjust.ts";
import { activePics, adjBatches, adjBoard, adjustedBy, cycle, dlOf, dq, doneList, hasDif, pname, primary, role, scope, soUlang } from "../domain/derive.ts";
import { S, repaint } from "../store/state.ts";
import { copyAdj, dlAdj } from "../store/files.ts";
import { bukaAdj, bukaUnduh, tandaiAdj } from "../store/adj.ts";
import { Btn, Card, Empty, FilterBar, FilterSelect, Note, Seg, Table } from "../components/ui.tsx";
import { Icon } from "../components/icons.tsx";
import { VirtualList } from "../components/VirtualList.tsx";

const PerSeg = () => <Seg label="Siklus" value={String(S.per)} onChange={(v) => { S.per = +v; S.batch = ""; repaint(); }} options={[["0", "Siklus ini"], ["1", "Siklus lalu"]]} />;
/* siklus (kecuali jadwal "sekali") dan, untuk Admin/Supervisor, filter PIC dalam satu toolbar.
   Filter PIC berlaku untuk Hasil dan Selisih, jadi keduanya menampilkannya. */
function ResultFilters() {
  const once = primary().freq === "sekali", withPic = role() !== "pic"; if (once && !withPic) return null;
  return <FilterBar label="Filter hasil">{!once && <PerSeg />}{withPic && <FilterSelect label="Filter PIC" value={S.hpic} onChange={(v) => { S.hpic = v; S.batch = ""; repaint(); }} list={[["", "Semua PIC"], ...activePics().map((p): [string, string] => [p.id, p.name])]} />}</FilterBar>;
}

export function Diff() {
  const l = doneList().filter(([, e]) => hasDif(e)).sort((a, b) => dq(b[1]) - dq(a[1]));
  if (!l.length) return <><ResultFilters /><div className="cd"><Empty icon="check" title="Belum ada rak dengan selisih." /></div></>;
  return (
    <>
      <ResultFilters />
      <div className="mut mb-2">{l.length} rak dengan selisih (terbesar di atas)</div>
      <VirtualList items={l} keyOf={([c]) => c} est={150} row={([c, e]) => (
        <Card flush title={<span className="flex flex-wrap items-center gap-2">{c}<span className="tg">{e.type === "item" ? "Item" : "Stock"}</span></span>} desc={`${pname(e.pic) || e.name} · ${fdt(e.t)}`} actions={<span className="tg w num">Selisih {dq(e)} pcs</span>}>
          <Table cols="minmax(0,2fr) minmax(0,1fr) 84px 84px 84px" head={["Item", "Kode", ["Sistem", "right"], ["Aktual", "right"], ["Selisih", "right"]]}>
            {e.rows.filter((x) => x.act !== x.sys || x.x).map((x, i) => {
              const d = r6(x.act - x.sys), txt = (d > 0 ? "+" : "") + d;
              return (
                <div className="tr" key={i}>
                  <div className="truncate"><b>{x.name}</b>{x.x ? <> <span className="tg ip">baru</span></> : null}</div>
                  <span className="dk num truncate text-mut">{x.sku}</span>
                  <span className="dk right num">{+x.sys}</span><b className="dk right num">{+x.act}</b>
                  <b className={`end right num ${d ? (d > 0 ? "text-wa" : "text-er") : "text-mut"}`}>{txt}</b>
                  <span className="mb sub mut num">{x.sku} · sistem {+x.sys} → aktual <b>{+x.act}</b></span>
                </div>
              );
            })}
          </Table>
        </Card>
      )} />
    </>
  );
}
/* papan kontrol Admin/Supervisor: berapa rak tiap PIC yang belum di-adjust. Ketuk baris untuk menyaring PIC. */
function Papan() {
  const b = adjBoard(); if (!b.n) return null;
  return (
    <Card flush title="Papan adjustment" desc="Per PIC pada siklus ini. Ketuk nama untuk melihat file adjustment PIC itu saja." id="papan">
      <div className="px-3.5 compact:px-4"><div className="gr grid-cols-3!"><div data-adj="selesai"><b>{b.n}</b><span>Selesai SO</span></div><div data-adj="belum"><b className={b.belum ? "text-wa" : ""}>{b.belum}</b><span>Belum di-adjust</span></div><div data-adj="sudah"><b>{b.sudah}</b><span>Sudah di-adjust</span></div></div></div>
      <Table cols="minmax(0,1.6fr) 64px 64px 64px 104px" head={["PIC", ["Selesai", "right"], ["Belum", "right"], ["Sudah", "right"], ["Selisih belum", "right"]]}>
        {b.rows.map((r) => (
          <button type="button" className={`tr ${S.hpic === r.id ? "bg-pbg!" : ""}`} key={r.id} data-pic={r.id} aria-pressed={S.hpic === r.id} onClick={() => { S.hpic = S.hpic === r.id ? "" : r.id; S.batch = ""; repaint(); }}>
            <b className="truncate">{pname(r.id) || "PIC"}</b>
            <span className="dk right num">{r.n}</span><b className={`dk right num ${r.belum ? "text-wa" : "text-mut"}`}>{r.belum}</b><span className="dk right num">{r.n - r.belum}</span><span className="dk right num">{r.dif ? `${r.dif} pcs` : "-"}</span>
            <b className={`end mb num ${r.belum ? "text-wa" : "text-ok"}`}>{r.belum ? `${r.belum} belum` : "Beres"}</b>
            <span className="mb sub mut num">{r.n} selesai · {r.n - r.belum} sudah{r.dif ? ` · selisih ${r.dif}` : ""}</span>
          </button>
        ))}
      </Table>
    </Card>
  );
}
export function Results() {
  const [copy, setCopy] = useState("");
  const sc = scope(), b = build(), per = cycle(S.per);
  /* kelompok "Simpan SO hari ini"; pemilihnya baru tampil setelah ada simpanan */
  const m = sc.batch?.m, batal = m ? (m.ids?.length || 0) - sc.sel.length : 0;
  const staf = role() !== "pic", adm = role() === "admin";
  const pilih = (sc.items.length > 0 || staf) && <FilterBar label="Kelompok simpanan">
    <FilterSelect id="batch" cls="flex-[1_1_100%]! md:flex-[0_1_26rem]!" label="Kelompok SO yang diunduh" value={sc.key} onChange={(v) => { S.batch = v; setCopy(""); repaint(); }} list={[
      ...(staf ? [["belum", `Belum di-adjust · ${sc.belum.length} rak`] as [string, string]] : sc.fresh.length ? [["new", `Belum disimpan · ${sc.fresh.length} rak`] as [string, string]] : []),
      ...sc.items.map((x): [string, string] => [x.m.id, `Disimpan ${fdt(x.m.t)} · ${x.list.length} rak${role() === "pic" ? "" : ` · ${pname(x.m.pic) || x.m.name}`}`]),
      ["all", `Semua rak siklus ini · ${sc.list.length} rak`],
    ]} />
  </FilterBar>;
  const kosong = !b.cs && !b.ci, ada = staf && sc.list.length > 0;
  if (kosong && !ada) return <><ResultFilters /><div className="cd"><Empty icon="file" title="Belum ada rak yang selesai SO pada siklus ini.">File adjustment muncul setelah ada rak yang disimpan.</Empty></div></>;
  const sudah = sc.sel.filter(([, e]) => adjustedBy(e.id)).length, baru = sc.sel.length - sudah, ulang = staf ? soUlang() : [], bd = staf ? adjBoard() : null, riwayat = staf ? adjBatches() : [];
  /* Admin: file yang sudah diunduh/disalin untuk semua hasil di pilihan ini dikunci sampai dibuka lagi */
  const kunci = (k: AdjFile, n: number) => adm && n === 0 && sc.sel.some(([, e]) => dlOf(k, e.id));
  const file = (k: AdjFile, t: string, d: string, n: number, cl: string) => { const lk = kunci(k, n), dl = lk ? sc.sel.map(([, e]) => dlOf(k, e.id)).filter(Boolean).reduce((a, b) => (a!.t > b!.t ? a : b)) : null; return (
    <div className="it flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3.5 py-3 compact:px-4">
      <span className="hidden size-9 flex-none place-items-center rounded-lg border border-bd bg-sub text-mut sm:grid"><Icon name="file" className="size-4.5" /></span>
      <div className="min-w-52 flex-1"><b>{t}</b><div className="mut">{d}</div>{dl && <div className="mut" data-dl-info={k}>Sudah diunduh {fdt(dl.t)} oleh {pname(dl.pic) || dl.name}</div>}</div>
      <span className={`tg num ${n ? "" : "text-mut!"}`}>{lk ? "Sudah diunduh" : `${n} baris`}</span>
      <div className="flex w-full gap-2 sm:w-auto">
        <Btn cls={`${cl} flex-1`} icon={lk ? "check" : "down"} disabled={!n} data-dl={k} aria-label={lk ? `${t} sudah diunduh` : `Unduh ${t}`} onClick={() => dlAdj(k)}>{lk ? "Sudah diunduh" : "Unduh"}</Btn>
        <Btn cls="s flex-1" icon="copy" disabled={!n} data-copy={k} onClick={async () => { const tx = await copyAdj(k); if (tx !== null) { setCopy(tx); setTimeout(() => (document.getElementById("cp") as HTMLTextAreaElement | null)?.select(), 0); } }}>Salin</Btn>
      </div>
      {lk && <Btn cls="s sm w-full sm:w-auto" data-act="dl-buka" data-k={k} onClick={() => bukaUnduh(k)}>Unduh ulang…</Btn>}
    </div>
  ); };
  return (
    <>
      <ResultFilters />
      {staf && <Papan />}
      {bd && bd.lalu > 0 && <Note id="adj-lalu">Siklus lalu masih punya <b>{bd.lalu} rak belum di-adjust</b>. <button type="button" className="btn s sm ml-1" onClick={() => { S.per = 1; S.batch = ""; repaint(); }}>Lihat siklus lalu</button></Note>}
      {pilih}
      {kosong && <Card><Empty icon="check" title={sc.key === "belum" ? "Semua hasil sudah di-adjust." : "Tidak ada rak di pilihan ini."}>{sc.key === "belum" ? "Rak baru yang selesai SO akan muncul di sini. Pilih \"Semua rak\" untuk melihat yang lama." : ""}</Empty></Card>}
      {!kosong && <Card title={`${b.cs + b.ci} rak selesai SO`} desc={`${m ? `Disimpan ${fdt(m.t)} oleh ${pname(m.pic) || m.name}` : sc.key === "new" ? "Belum disimpan" : `Sejak ${fdt(per.start)}`} · ${b.cs} rak koreksi Stock · ${b.ci} rak koreksi Item`} />}
      {ulang.length > 0 && <Note id="so-ulang"><b>{ulang.length} rak di-SO ulang setelah di-adjust</b> ({ulang.slice(0, 6).join(", ")}{ulang.length > 6 ? ", …" : ""}). Selisihnya dihitung dari stok WMS yang tersimpan; pastikan data WMS terbaru sudah di-import sebelum file ini di-upload.</Note>}
      {batal > 0 && <Note>{batal} rak dari simpanan ini sudah dibatalkan atau di-SO ulang, jadi tidak ikut file ini.</Note>}
      {staf ? sudah > 0 && <Note id="sudah-adj"><b>{sudah} rak di pilihan ini sudah di-adjust</b> dan sudah masuk WMS. Jangan upload ulang.</Note>
        : sc.key === "all" && sc.items.length > 0 && <Note>Pilihan ini <b>termasuk rak dari simpanan sebelumnya</b>. Jangan upload ulang yang sudah masuk WMS.</Note>}
      {!kosong && <Card flush title="File adjustment">
        <div className="it bg-sub px-3.5 py-2.5 compact:px-4"><Note cls="mb-0!"><b>Tahap 1</b> dulu sampai selesai: keluarkan item WMS yang salah (NOL). Baru <b>Tahap 2</b>: satu berkas Stock berisi penyesuaian − / + (selisih qty dan item aktual). Tahap 1 kosong = dilewati.</Note></div>
        {file("n0", "Adjustment Tahap 1 · Keluarkan item WMS yang salah (NOL)", "Minus sebesar stok sistem", b.n0.length, "")}
        {file("st", "Adjustment Tahap 2 · Stock (− / +)", "Selisih jumlah dan item aktual baru", b.st.length, "")}
        {adm && baru > 0 && (
          <div className="px-3.5 py-3 compact:px-4">
            <Btn cls="o lg block" icon="check" data-act="adj-done" onClick={tandaiAdj}>Tandai sudah di-upload ({baru} rak)</Btn>
            <div className="mut mt-2">Ketuk setelah Tahap 1 dan Tahap 2 selesai di-upload ke WMS, supaya rak ini tidak ikut file berikutnya.</div>
          </div>
        )}
      </Card>}
      {riwayat.length > 0 && (
        <Card flush title="Riwayat adjustment" desc="Catatan rak yang sudah di-upload ke WMS." id="riwayat-adj">
          {riwayat.slice(0, 8).map(({ e, n }) => (
            <div className="it flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3 compact:px-4" key={e.id} data-adj-id={e.id}>
              <div className="min-w-44 flex-1"><b>{n} rak</b><div className="mut">{fdt(e.t)} · {pname(e.pic) || e.name}</div></div>
              {adm && <Btn cls="s sm" data-act="adj-buka" onClick={() => bukaAdj(e)}>Buka lagi</Btn>}
            </div>
          ))}
        </Card>
      )}
      {copy && <textarea id="cp" readOnly value={copy} aria-label="Isi untuk disalin" />}
    </>
  );
}

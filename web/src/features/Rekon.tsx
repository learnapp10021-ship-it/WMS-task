import { useMemo } from "react";
import { analisa } from "../domain/rekon.ts";
import { RK, BYL, type By, dlRekon, loadRekon, resetRekon, runRekon } from "../store/rekon.ts";
import { PRO } from "../store/pro.ts";
import { repaint } from "../store/state.ts";
import { Btn, Card, Chip, ChipRow, Empty, FilterBar, Note, SearchBox } from "../components/ui.tsx";
import { Icon } from "../components/icons.tsx";

const fmt = (n: number | null) => (n == null ? "-" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(n));
const FOCUS = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pri";
const Col = ({ id, label, v, k }: { id: string; label: string; v: number; k: "kc" | "ic" | "qc" | "dc" | "uc" }) => (
  <div><label htmlFor={id}>{label}</label>
    <select id={id} value={v} onChange={(e) => { RK[k] = +e.target.value; repaint(); }}>
      <option value={-1}>(tidak dipakai)</option>{RK.T!.head.map((h, i) => <option key={i} value={i}>{h}</option>)}
    </select></div>
);
export function Rekon() {
  const T = RK.T, by = RK.by, n = PRO.list.length;
  const r = useMemo(() => runRekon(), [PRO.list, T, RK.kc, RK.ic, RK.qc, RK.dc, RK.uc, by]);
  const q = RK.q.trim().toLowerCase();
  const rows = useMemo(() => {
    if (!r) return [];
    const all = [...r.no, ...r.qd, ...r.idf.filter((x) => !x.qd), ...r.of, ...r.ok.filter((x) => !x.qd && !x.idf)];
    const f = (x: (typeof all)[number]) => RK.f === "all" || (RK.f === "ok" ? x.k === "ok" && !x.qd && !x.idf : RK.f === "qd" ? x.qd : RK.f === "idf" ? x.idf : x.k === RK.f);
    return all.filter((x) => f(x) && (!q || [x.key, x.a?.kode, x.a?.nama, x.ci, x.a?.ref].join(" ").toLowerCase().includes(q)));
  }, [r, RK.f, q]);
  return (
    <>
      <Card title="Rekonsiliasi" desc={`Cocokkan Pra RO di aplikasi (${n} Pra RO) dengan file pembanding, mis. data RO/PO atau penerimaan. Logika sama dengan menu Clearing di App Reporting: cek per nomor, qty, dan kode item.`}
        actions={<div className="flex flex-wrap gap-2">
          <label htmlFor="rk-f" className={`btn sm m-0! w-auto! cursor-pointer ${FOCUS}`}><Icon name="up" />{T ? "Ganti file" : "Pilih file pembanding"}
            <input type="file" id="rk-f" accept=".xls,.xlsx,.csv" aria-label="File pembanding rekonsiliasi" className="sr-only" onChange={(e) => { loadRekon(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {T && <Btn cls="s sm" onClick={resetRekon}>Hapus</Btn>}
        </div>}>
        <div className="cd-b">
          {!n && <Note kind="er">Belum ada Pra RO di aplikasi. Impor dulu di tab Monitoring.</Note>}
          <label htmlFor="rk-by">Cocokkan nomor pembanding dengan</label>
          <select id="rk-by" value={by} onChange={(e) => { RK.by = e.target.value as By; repaint(); }}>{(Object.keys(BYL) as By[]).map((k) => <option key={k} value={k}>{BYL[k]}</option>)}</select>
          {T && <>
            <div className="mut mt">File: <b>{RK.fn}</b> · {T.rows.length} baris. Cek kolom yang dipakai:</div>
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Col id="rk-kc" label="Kolom nomor" v={RK.kc} k="kc" /><Col id="rk-ic" label="Kolom kode item" v={RK.ic} k="ic" />
              <Col id="rk-qc" label="Kolom qty" v={RK.qc} k="qc" /><Col id="rk-dc" label="Kolom tanggal (untuk revisi terbaru)" v={RK.dc} k="dc" />
            </div></>}
        </div>
      </Card>
      {!T ? <Card><Empty icon="file" title="Pilih file pembanding">File .xls, .xlsx, atau .csv dengan kolom nomor, kode item, dan qty.</Empty></Card>
        : !r ? <Note kind="er">{RK.kc < 0 ? "Pilih kolom nomor dulu." : by !== "no" ? `Tidak ada Pra RO yang punya ${BYL[by]}. Coba pilih No. Pra RO.` : "Tidak ada data Pra RO yang bisa dibandingkan."}</Note> : (
        <>
          <section className="cd grid grid-cols-2 gap-2 text-center sm:grid-cols-5" aria-label="Ringkasan rekonsiliasi">
            {([["Cocok", r.ok.filter((x) => !x.qd && !x.idf).length, ""], ["Qty beda", r.qd.length, "text-er"], ["Kode item beda", r.idf.length, "text-wa"], ["Belum di pembanding", r.no.length, "text-er"], ["Hanya di pembanding", r.of.length, "text-wa"]] as const).map(([l, v, c]) => <div key={l}><b className={`block text-xl tabular-nums ${v ? c : ""}`}>{v}</b><span className="mut">{l}</span></div>)}
          </section>
          {r.conv.length > 0 && <Note kind="in">{r.conv.length} barang cocok setelah satuan dikonversi otomatis (mis. ikat vs pcs).</Note>}
          <FilterBar label="Filter hasil">
            <SearchBox id="rk-q" value={RK.q} onChange={(v) => { RK.q = v; RK.lim = 60; repaint(); }} placeholder="Cari nomor atau item…" label="Cari hasil" />
            <ChipRow label="Hasil">
              {([["all", "Semua"], ["qd", "Qty beda"], ["idf", "Kode beda"], ["no", "Belum di pembanding"], ["of", "Hanya di pembanding"], ["ok", "Cocok"]] as const).map(([k, l]) => <Chip key={k} on={RK.f === k} onClick={() => { RK.f = k; RK.lim = 60; repaint(); }}>{l}</Chip>)}
            </ChipRow>
            <Btn cls="s sm" icon="down" aria-label="Unduh hasil rekonsiliasi (Excel)" onClick={() => dlRekon(r)}>Excel</Btn>
          </FilterBar>
          <Card flush>
            {rows.length ? <div role="list" aria-label="Hasil rekonsiliasi">
              {rows.slice(0, RK.lim).map((x, i) => {
                const st = x.k === "no" ? ["Belum di pembanding", "od"] : x.k === "of" ? ["Hanya di pembanding", "w"] : x.qd ? ["Qty beda", "od"] : x.idf ? ["Kode item beda", "w"] : ["Cocok", "ok"], A = analisa(x);
                return (
                  <div role="listitem" className="it" key={x.key + i} data-rk={x.k}>
                    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><b>{x.key}</b>{x.a && x.a.ref !== x.key && <span className="mut"> · Pra RO {x.a.ref}</span>}
                      <div className="mut truncate">{x.a?.nama || x.a?.kode || x.ci || "-"}{x.a?.nama && x.a.kode ? ` · ${x.a.kode}` : ""}</div></div><span className={`tg ${st[1]}`}>{st[0]}</span></div>
                    {x.k !== "of" && x.k !== "no" || x.k === "of" ? <div className="mut basis-full tabular-nums">Aplikasi: <b>{fmt(x.q1)}</b> · Pembanding: <b>{fmt(x.q2)}</b>{x.q1 != null && x.q2 != null && x.q1 !== x.q2 ? ` · selisih ${fmt(x.q2 - x.q1)}` : ""}</div> : null}
                    {A.map((t, j) => <div key={j} className="basis-full text-sm text-tx2">• {t}</div>)}
                  </div>
                );
              })}
              {rows.length > RK.lim && <div className="p-3"><Btn cls="s" onClick={() => { RK.lim += 100; repaint(); }}>Tampilkan lebih banyak ({rows.length - RK.lim})</Btn></div>}
            </div> : <div className="cd-b mut">Tidak ada hasil untuk filter ini.</div>}
          </Card>
        </>
      )}
    </>
  );
}

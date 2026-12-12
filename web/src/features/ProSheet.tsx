import { useState } from "react";
import { fdy } from "../lib/util.ts";
import { type Pro, STAGES, ageDays, dateMs, isDone, itemsText, lastStep, overdue, parseItems, stageTone } from "../domain/pro.ts";
import { deletePro, proOf, savePraRO, setProg } from "../store/pro.ts";
import { closeSheet } from "../store/rack.ts";
import { Btn, Note } from "../components/ui.tsx";
import { SheetHead } from "../components/Shell.tsx";

const tgl = (d: string) => (d ? fdy(dateMs(d)) : "-");
const tgls = (d: string) => (d ? new Date(dateMs(d)).toLocaleString("id-ID", { day: "numeric", month: "short", hour: d.length > 10 ? "2-digit" : undefined, minute: d.length > 10 ? "2-digit" : undefined }) : "-");
const SRC = ["EAM", "QAD", "Manual"];
export function ProSheet({ id }: { id: string }) {
  const p = proOf(id) as Pro | undefined, [edit, setEdit] = useState(!p), [err, setErr] = useState("");
  const [f, setF] = useState(() => ({ no: p?.no || "", src: p?.src || "Manual", dept: p?.dept || "", pemohon: p?.pemohon || "", butuh: p?.butuh?.slice(0, 10) || "", ket: p?.ket || "", prog: p?.prog || STAGES[0], ro: p?.ro || "", note: p?.note || "", items: itemsText(p?.items || []) }));
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  if (!p && id) return <><SheetHead title="Pra RO" /><div className="sb"><Note>Pra RO tidak ditemukan.</Note></div></>;
  if (!edit && p) {
    const ls = lastStep(p), age = ageDays(p), late = overdue(p);
    return (
      <>
        <SheetHead title={`Pra RO ${p.no}`} sub={`${p.src || "Manual"}${p.ro ? ` · RO ${p.ro}` : ""}${p.ref ? ` · Ref ${p.ref}` : ""}`} />
        <div className="sb">
          <div className="flex flex-wrap items-center gap-2"><span className={`tg ${stageTone(p.prog)}`}>{p.prog}</span>{late && <span className="tg od">Lewat tgl butuh</span>}{p.manual && <span className="tg">Manual</span>}</div>
          <div className="mut mt-1">{[p.dept, p.bu, p.site].filter(Boolean).join(" · ")}</div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm"><span className="mut">Pemohon</span><b>{p.pemohon || "-"}</b><span className="mut">Tgl butuh</span><b>{tgl(p.butuh)}</b><span className="mut">Tgl akhir</span><b>{tgl(p.akhir)}</b>{!isDone(p.prog) && age != null && <><span className="mut">Umur</span><b>{age} hari</b></>}{!isDone(p.prog) && ls && <><span className="mut">Tahap terakhir</span><b>{ls.k}</b></>}</div>
          {p.ket && <Note kind="in" cls="mt">{p.ket}</Note>}
          <label htmlFor="pr-prog">Ubah status</label>
          <select id="pr-prog" value={p.prog} onChange={(e) => setProg(p.no, e.target.value)}>{[...new Set([...STAGES, p.prog])].map((s) => <option key={s}>{s}</option>)}</select>
          <h2>Barang ({p.items.length})</h2>
          {p.items.length ? p.items.map((i, n) => <div className="it" key={n}><div><b>{i.nama || i.kode}</b><div className="mut">{i.kode}{i.spek ? ` · ${i.spek}` : ""} · {i.qty} {i.um}</div></div></div>) : <div className="mut">Belum ada barang.</div>}
          {p.steps.some((s) => s.who || s.t) && <><h2>Alur approval</h2>
            <ol className="m-0 list-none! p-0">{p.steps.map((s, n) => <li key={n} className="flex items-start gap-2"><span className={`mt-1 size-2.5 flex-none rounded-full ${s.t || s.who ? "bg-ok" : "bg-bd"}`} /><span className="min-w-0 flex-1"><b>{s.k}</b><span className="mut block">{s.who || s.t ? `${s.who || "-"} · ${tgls(s.t)}` : "belum / tidak ada"}</span></span></li>)}</ol></>}
          {p.note && <><h2>Catatan</h2><div>{p.note}</div></>}
          <h2>Riwayat status</h2>
          {p.log.slice().reverse().map((l, n) => <div key={n} className="mut">{new Date(l.t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {l.by}: {l.text}</div>)}
        </div>
        <div className="sf flex gap-2"><Btn cls="dg" icon="trash" data-act="pro-del" onClick={() => deletePro(p.no)}>Hapus</Btn><Btn data-act="pro-edit" onClick={() => setEdit(true)}>Ubah</Btn></div>
      </>
    );
  }
  const imp = !!p && !p.manual;
  return (
    <>
      <SheetHead title={p ? `Ubah Pra RO ${p.no}` : "Input Pra RO manual"} />
      <div className="sb">
        {err && <Note kind="er" role="alert">{err}</Note>}
        <label htmlFor="pf-no">No. Pra RO</label><input id="pf-no" value={f.no} onChange={set("no")} autoComplete="off" disabled={imp} />
        <label htmlFor="pf-src">Sumber</label><select id="pf-src" value={f.src} onChange={set("src")} disabled={imp}>{SRC.map((s) => <option key={s}>{s}</option>)}</select>
        <label htmlFor="pf-prog">Status</label><select id="pf-prog" value={f.prog} onChange={set("prog")}>{[...new Set([...STAGES, f.prog])].map((s) => <option key={s}>{s}</option>)}</select>
        <label htmlFor="pf-dept">Departemen</label><input id="pf-dept" value={f.dept} onChange={set("dept")} />
        <label htmlFor="pf-pem">Pemohon</label><input id="pf-pem" value={f.pemohon} onChange={set("pemohon")} />
        <label htmlFor="pf-ro">No. RO (bila sudah ada)</label><input id="pf-ro" value={f.ro} onChange={set("ro")} autoComplete="off" />
        <label htmlFor="pf-tgl">Tgl butuh</label><input id="pf-tgl" type="date" value={f.butuh} onChange={set("butuh")} />
        <label htmlFor="pf-ket">Keterangan</label><input id="pf-ket" value={f.ket} onChange={set("ket")} />
        {!imp && <><label htmlFor="pf-it">Barang (satu per baris: kode | nama | qty | satuan)</label><textarea id="pf-it" spellCheck={false} value={f.items} onChange={set("items")} placeholder={"83040020172 | CAT NIPPE 480 HITAM | 6 | Kl"} /></>}
        <label htmlFor="pf-note">Catatan admin</label><input id="pf-note" value={f.note} onChange={set("note")} />
        {imp && <Note kind="in" cls="mt">Barang dan alur approval dari file tidak diubah di sini; impor ulang file untuk memperbaruinya.</Note>}
      </div>
      <div className="sf flex gap-2"><Btn cls="s" onClick={() => (p ? setEdit(false) : closeSheet())}>Batal</Btn>
        <Btn data-act="pro-save" onClick={() => { const e = savePraRO(p?.no || "", { ...f, items: parseItems(f.items) }); if (e) setErr(e); else if (p) { setErr(""); setEdit(false); } else closeSheet(); }}>Simpan</Btn></div>
    </>
  );
}

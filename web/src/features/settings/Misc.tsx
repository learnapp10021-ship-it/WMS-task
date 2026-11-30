import { useEffect, useState } from "react";
import type { AdjKey } from "../../lib/types.ts";
import { fdt } from "../../lib/util.ts";
import { ADJL, FREQ, ROLE } from "../../domain/config.ts";
import { conf, period, pname, primary } from "../../domain/derive.ts";
import { R } from "../../store/state.ts";
import { editDue, linkAccount, loadProfiles, saveAdj, schedDesc, setStrict } from "../../store/admin.ts";
import { Btn, Card, Check, Empty, Note, Options, Table, run } from "../../components/ui.tsx";

export function Deadlines() {
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="mut max-w-xl">Siklus utama menentukan kapan status rak kembali menjadi Belum SO. Riwayat pekerjaan tidak dihapus.</div>
        <Btn cls="w-full md:w-auto" onClick={() => editDue("")}>+ Tambah deadline</Btn>
      </div>
      <div className="cd flush">
        <Table cols="minmax(160px,1.4fr) minmax(180px,2fr) minmax(90px,1fr) minmax(130px,1.1fr)" head={["Deadline", "Jadwal & target", "Berlaku untuk", "Batas berikut"]}>
          {conf().sched.map((s) => { const p = period(s); return (
            <button type="button" className={`rk tr ${s.active ? "" : "text-mut"}`} key={s.id} data-due={s.id} onClick={() => run(() => editDue(s.id))}>
              <span className="flex flex-wrap items-center gap-1.5"><b>{s.name}</b> <span className="tg">{FREQ[s.freq]}</span>{s.id === primary().id && <> <span className="tg ip">Siklus utama</span></>}{!s.active && <> <span className="tg w">Nonaktif</span></>}</span>
              <span className="sub mut">{schedDesc(s)}</span>
              <span className="sub mut truncate">{s.who.length ? s.who.map(pname).join(", ") : "Semua PIC"}</span>
              <span className="sub mut num">{s.active ? <><span className="mo">Batas berikut </span>{fdt(p.due)}{Date.now() > p.due ? " (sudah lewat)" : ""}</> : "–"}</span>
              <span className="mb end mut" aria-hidden="true">›</span>
            </button>); })}
        </Table>
      </div>
    </>
  );
}
const RIGHTS: [string, string][] = [["Admin", "Mengatur PIC, area, rak, deadline, dan akses."], ["Supervisor", "Memantau progress, selisih, hasil, dan riwayat. Tidak bisa mengubah."], ["PIC", "Hanya melihat dan mengerjakan area yang ditugaskan."]];
export function Access() {
  const ak = Object.entries(R.akun).sort((a, b) => String(b[1].t).localeCompare(String(a[1].t))), people = conf().people.filter((p) => p.active);
  const ids = ak.map((a) => a[0]);
  useEffect(() => { if (R.db && R.user && ids.length) loadProfiles(ids); }, [ids.join()]);
  return (
    <div className="cols">
      <div>
        <Card flush title="Hak akses">{RIGHTS.map(([r, d]) => <div className="it flex gap-3 px-3.5 py-2.5 compact:px-4" key={r}><b className="w-24 flex-none">{r}</b><span className="mut">{d}</span></div>)}</Card>
        <Card><Check checked={conf().strict} onChange={(v) => setStrict(v)}><b>Wajib akun tertaut</b></Check><div className="mut">Aktif: pengguna tidak bisa memilih nama sendiri. Akunnya harus ditautkan di Tautkan akun ke pengguna. Pemilik aplikasi tetap bisa masuk.</div></Card>
        <Note kind="in">Pengaturan dan riwayat perubahan hanya bisa ditulis oleh pemilik atau Editor (dijaga database). PIN, penautan akun, dan batas area PIC dijaga oleh aplikasi, jadi beri akses hanya kepada orang yang dipercaya.</Note>
      </div>
      <Card flush title="Tautkan akun ke pengguna">
        {R.sync.on ? <Empty title="Memakai akun tim">Pada data bersama, semua perangkat masuk dengan akun tim lalu memilih pengguna. Lindungi Admin dan Supervisor dengan PIN.</Empty>
          : !R.db ? <Empty title="Belum tersambung">Penautan akun tersedia setelah aplikasi dibuka dari link yang dibagikan. Dalam mode lokal, gunakan PIN.</Empty>
          : !ak.length ? <Empty title="Belum ada akun.">Akun muncul setelah PIC membuka link aplikasi dan punya akses tulis.</Empty>
          : ak.map(([uid, a]) => { const linked = conf().people.find((p) => p.uid === uid), name = R.profiles[uid] || "Akun tanpa nama"; return <div className="it px-3.5 py-3 compact:px-4" key={uid}><b>{name}{uid === R.uid ? " (kamu)" : ""}</b><div className="mut">Terakhir memilih: {pname(a.who) || "-"} · {a.t ? fdt(a.t) : ""}</div><select className="mt-2" data-link={uid} aria-label={`Tautkan akun ${name}`} value={linked?.id || ""} onChange={(e) => linkAccount(uid, e.target.value)}><Options list={[["", "Tidak ditautkan"], ...people.map((p): [string, string] => [p.id, `${p.name} (${ROLE[p.role]})`])]} /></select></div>; })}
      </Card>
    </div>
  );
}
export function FileSettings() {
  const [f, setF] = useState(() => ({ ...conf().adj }));
  return (
    <Card title="Isi file adjustment" desc="Rak ditulis tanpa strip sebelum huruf terakhir (A1-03-A menjadi A1-03A)." cls="max-w-3xl">
      <div className="grid gap-x-4 sm:grid-cols-2">{(Object.entries(ADJL) as [AdjKey, string][]).map(([k, l]) => <div key={k}><label htmlFor={`j_${k}`}>{l}</label><input type="text" id={`j_${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}</div>
      <div className="mt-4 flex justify-end"><Btn cls="w-full sm:w-auto sm:min-w-32" data-act="saveAdj" onClick={() => saveAdj(f)}>Simpan</Btn></div>
    </Card>
  );
}

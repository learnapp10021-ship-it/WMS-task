import { useEffect, useState } from "react";
import type { AdjKey } from "../../lib/types.ts";
import { fdt } from "../../lib/util.ts";
import { ADJL, FREQ, ROLE } from "../../domain/config.ts";
import { conf, period, pname, primary, roundMode } from "../../domain/derive.ts";
import { R } from "../../store/state.ts";
import { editDue, linkAccount, loadProfiles, saveAdj, schedDesc, setReopen, setStrict } from "../../store/admin.ts";
import { Btn, Check, Options, run } from "../../components/ui.tsx";

export function Deadlines() {
  return (
    <>
      <Btn cls="mb-2.5" onClick={() => editDue("")}>+ Tambah deadline</Btn>
      {conf().sched.map((s) => { const p = period(s); return (
        <button type="button" className={`rk ${s.active ? "" : "opacity-65"}`} key={s.id} data-due={s.id} onClick={() => run(() => editDue(s.id))}>
          <span className="min-w-0 flex-1"><b>{s.name}</b> <span className="tg">{FREQ[s.freq]}</span>{s.id === primary().id && <> <span className="tg ip">Siklus utama</span></>}{!s.active && <> <span className="tg w">Nonaktif</span></>}<br /><span className="mut">{schedDesc(s)}<br />{s.who.length ? s.who.map(pname).join(", ") : "Semua PIC"}{s.active ? ` · batas berikut ${fdt(p.due)}${Date.now() > p.due ? " (sudah lewat)" : ""}` : ""}</span></span>
          <span className="mut">Ubah ›</span>
        </button>); })}
      <div className="cd mt"><label htmlFor="reopen" className="mt-0!">Rak yang sudah SO muncul lagi</label>
        <select id="reopen" value={roundMode() ? "round" : "cycle"} onChange={(e) => setReopen(e.target.value === "cycle")}><Options list={[["round", "Saat Admin memulai putaran baru"], ["cycle", "Otomatis tiap siklus utama"]]} /></select>
        <div className="mut mt">{roundMode() ? "Putaran baru dimulai di Pengaturan → Area & Rak. Target deadline dihitung dari rak yang masih terbuka." : "Siklus utama menentukan kapan status rak kembali menjadi Belum SO."} Riwayat pekerjaan tidak dihapus.</div>
      </div>
    </>
  );
}
export function Access() {
  const ak = Object.entries(R.akun).sort((a, b) => String(b[1].t).localeCompare(String(a[1].t))), people = conf().people.filter((p) => p.active);
  const ids = ak.map((a) => a[0]);
  useEffect(() => { if (R.db && R.user && ids.length) loadProfiles(ids); }, [ids.join()]);
  return (
    <>
      <div className="cd"><b>Hak akses</b><div className="it"><div><b>Admin</b><div className="mut">Mengatur PIC, area, rak, deadline, dan akses.</div></div></div><div className="it"><div><b>Supervisor</b><div className="mut">Memantau progress, selisih, hasil, dan riwayat. Tidak bisa mengubah.</div></div></div><div className="it"><div><b>PIC</b><div className="mut">Hanya melihat dan mengerjakan area yang ditugaskan.</div></div></div></div>
      <div className="cd"><Check checked={conf().strict} onChange={(v) => setStrict(v)}><b>Wajib akun tertaut</b></Check><div className="mut">Aktif: pengguna tidak bisa memilih nama sendiri. Akunnya harus ditautkan di bawah. Pemilik aplikasi tetap bisa masuk.</div></div>
      <h2>Tautkan akun ke pengguna</h2>
      {!R.db ? <div className="cd mut">Penautan akun tersedia setelah aplikasi dibuka dari link yang dibagikan. Dalam mode lokal, gunakan PIN.</div>
        : !ak.length ? <div className="cd mut">Belum ada akun. Akun muncul setelah PIC membuka link aplikasi dan punya akses tulis.</div>
        : ak.map(([uid, a]) => { const linked = conf().people.find((p) => p.uid === uid), name = R.profiles[uid] || "Akun tanpa nama"; return <div className="cd" key={uid}><b>{name}{uid === R.uid ? " (kamu)" : ""}</b><div className="mut">Terakhir memilih: {pname(a.who) || "-"} · {a.t ? fdt(a.t) : ""}</div><select className="mt" data-link={uid} aria-label={`Tautkan akun ${name}`} value={linked?.id || ""} onChange={(e) => linkAccount(uid, e.target.value)}><Options list={[["", "Tidak ditautkan"], ...people.map((p): [string, string] => [p.id, `${p.name} (${ROLE[p.role]})`])]} /></select></div>; })}
      <div className="al in">Pengaturan dan riwayat perubahan hanya bisa ditulis oleh pemilik atau Editor (dijaga database). PIN, penautan akun, dan batas area PIC dijaga oleh aplikasi, jadi beri akses hanya kepada orang yang dipercaya.</div>
    </>
  );
}
export function FileSettings() {
  const [f, setF] = useState(() => ({ ...conf().adj }));
  return <div className="cd"><b>Isi file adjustment</b>{(Object.entries(ADJL) as [AdjKey, string][]).map(([k, l]) => <div key={k}><label htmlFor={`j_${k}`}>{l}</label><input type="text" id={`j_${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}<Btn cls="mt" data-act="saveAdj" onClick={() => saveAdj(f)}>Simpan</Btn><div className="mut mt">Rak ditulis tanpa strip sebelum huruf terakhir (A1-03-A menjadi A1-03A).</div></div>;
}

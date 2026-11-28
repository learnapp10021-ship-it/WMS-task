import { useState } from "react";
import type { Person, Role } from "../lib/types.ts";
import { ROLE } from "../domain/config.ts";
import { areasOf, conf } from "../domain/derive.ts";
import { DEMO, R } from "../store/state.ts";
import { doLogin } from "../store/rack.ts";
import { exitDemo, startDemo } from "../store/demo.ts";
import { Btn } from "../components/ui.tsx";

const ini = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => (w[0] || "").toUpperCase()).join("") || "?";
const TONE: Record<Role, string> = { pic: "bg-pbg text-pri", supervisor: "bg-wbg text-wa", admin: "bg-tx text-bg" };
const SVG = "size-5 flex-none fill-none stroke-current stroke-2";

function UserCard({ p }: { p: Person }) {
  return (
    <button type="button" data-user={p.id} className="uc" onClick={() => doLogin(p.id)}>
      <span className={`av ${TONE[p.role]}`} aria-hidden="true">{ini(p.name)}</span>
      <span className="min-w-0 flex-1">
        <b className="block truncate">{p.name}</b>
        <span className="mut block truncate">{ROLE[p.role]}{p.role === "pic" ? ` · Area ${areasOf(p.id).join(", ") || "belum ditugaskan"}` : ""}</span>
      </span>
      {p.pin && <><svg viewBox="0 0 24 24" aria-hidden="true" className={`${SVG} text-mut`} strokeLinecap="round" strokeLinejoin="round"><path d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3" /></svg><span className="sr-only">Dilindungi PIN</span></>}
      <svg viewBox="0 0 24 24" aria-hidden="true" className={`${SVG} text-mut`} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
    </button>
  );
}

export function Login() {
  const [q, setQ] = useState("");
  const P = conf().people.filter((p) => p.active), k = q.trim().toLowerCase();
  const grp = (r: Role) => P.filter((p) => p.role === r && (!k || p.name.toLowerCase().includes(k)));
  const adm = R.db && !R.editor ? [] : grp("admin"), pic = grp("pic"), spv = grp("supervisor");
  const none = k && !pic.length && !spv.length && !adm.length;
  return (
    <>
      <section className="hero" aria-labelledby="lg-t">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-12 flex-none place-items-center rounded-xl bg-white/20" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-white stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 3v18M20 3v18M4 9h16M4 17h16" /></svg>
          </span>
          <div className="min-w-0">
            <h1 id="lg-t" className="m-0! text-2xl!">SO Rak WMS</h1>
            <div className="text-[15px] opacity-90">Stock opname per rak</div>
          </div>
        </div>
        {DEMO
          ? <div className="rounded-xl bg-white/15 px-3 py-2 text-[15px]"><b>Mode demo.</b> Pilih peran untuk mencoba. Semua data di sini hanya contoh dan tidak mengubah data asli.</div>
          : (
            <>
              <div className="text-[15px] opacity-90">Ketuk namamu untuk masuk. Pilihan akan diingat di perangkat ini.</div>
              <button type="button" data-act="demo" className="mt-3 min-h-12 w-full cursor-pointer rounded-xl bg-white/20 px-4 py-2 font-semibold text-white" onClick={startDemo}>Coba mode demo</button>
              <div className="mt-1.5 text-center text-[13px] opacity-85">Data contoh, data asli tidak tersentuh.</div>
            </>
          )}
      </section>

      {P.length > 6 && <><label htmlFor="lg-q" className="sr-only">Cari nama</label><input id="lg-q" type="search" placeholder="Cari nama…" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} /></>}

      {none ? <div className="mut mt">Tidak ada nama yang cocok.</div> : (
        <>
          <h2>PIC</h2>{pic.length ? pic.map((p) => <UserCard key={p.id} p={p} />) : <div className="mut">Belum ada PIC aktif.</div>}
          {spv.length > 0 && <><h2>Supervisor</h2>{spv.map((p) => <UserCard key={p.id} p={p} />)}</>}
          {adm.length ? <><h2>Admin</h2>{adm.map((p) => <UserCard key={p.id} p={p} />)}</> : !k && <div className="mut mt">Menu Admin hanya tampil untuk pemilik atau Editor aplikasi ini.</div>}
        </>
      )}

      {DEMO && <Btn cls="s mt-5" data-act="exit-demo" onClick={exitDemo}>Keluar dari mode demo</Btn>}
      <div className="mut mt-5 text-center">{DEMO ? "Data demo tersimpan di perangkat ini, terpisah dari data asli." : R.db ? "Tersambung ke penyimpanan bersama." : "Mode lokal · data tersimpan di perangkat ini."}</div>
    </>
  );
}

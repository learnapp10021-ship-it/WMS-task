import { useEffect, useRef, useState } from "react";
import type { Person, Role } from "../lib/types.ts";
import { ROLE } from "../domain/config.ts";
import { areasOf, conf } from "../domain/derive.ts";
import { DEMO, R } from "../store/state.ts";
import { loginWith } from "../store/rack.ts";
import { exitDemo, startDemo } from "../store/demo.ts";
import { Btn } from "../components/ui.tsx";

const SVG = "size-5 flex-none fill-none stroke-current stroke-[1.75]";
const GROUPS: [Role, string][] = [["pic", "PIC"], ["supervisor", "Supervisor"], ["admin", "Admin"]];

export function Login() {
  const [id, setId] = useState(""), [pin, setPin] = useState(""), [show, setShow] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);
  const P = conf().people.filter((p) => p.active && !(p.role === "admin" && R.db && !R.editor));
  const sel: Person | undefined = P.find((p) => p.id === id);
  const needPin = !!sel && !!sel.pin && !R.owner;
  useEffect(() => { if (needPin) pinRef.current?.focus(); }, [id, needPin]);
  const ready = !!sel && (!needPin || pin.trim().length > 0) && !busy;
  const submit = async () => {
    if (!ready) return; setBusy(true);
    try { const e = await loginWith(id, pin); if (e) { setErr(e); setPin(""); pinRef.current?.focus(); } } finally { setBusy(false); }
  };
  const sub = sel ? `${ROLE[sel.role]}${sel.role === "pic" ? ` · Area ${areasOf(sel.id).join(", ") || "belum ditugaskan"}` : ""}` : "";
  return (
    <div className="mx-auto w-full max-w-[400px] pt-4 sm:pt-12">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-3 grid size-16 place-items-center rounded-2xl text-white shadow-[0_10px_24px_-10px_rgba(30,58,138,.6)]" aria-hidden="true" style={{ background: "linear-gradient(135deg,#1e3a8a,#2563eb)" }}>
          <svg viewBox="0 0 24 24" className="size-8 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 3v18M20 3v18M4 9h16M4 17h16" /></svg>
        </span>
        <h1 className="m-0! text-2xl!">SO Rak WMS</h1>
        <div className="mut mt-0.5">Stock opname per rak</div>
      </div>

      <div className="cd p-5! sm:p-6!">
        <b className="mb-1 block text-lg tracking-tight">Masuk</b>
        <div className="mut mb-1">{DEMO ? "Mode demo: pilih peran untuk mencoba. Data hanya contoh." : "Pilih pengguna lalu masukkan PIN."}</div>

        <label htmlFor="lg-user">Pengguna</label>
        <select id="lg-user" value={id} onChange={(e) => { setId(e.target.value); setPin(""); setErr(""); }}>
          <option value="">Pilih pengguna…</option>
          {GROUPS.map(([r, l]) => { const g = P.filter((p) => p.role === r); return g.length ? <optgroup key={r} label={l}>{g.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup> : null; })}
        </select>
        {sub && <div className="mut mt-1.5" id="lg-sub">{sub}</div>}
        {!P.length && <div className="mut mt-1.5">Belum ada pengguna aktif.</div>}

        <label htmlFor="lg-pin">PIN</label>
        <div className="relative">
          <input id="lg-pin" ref={pinRef} className="pr-12!" type={show ? "text" : "password"} inputMode="numeric" autoComplete="off" disabled={!needPin}
            placeholder={!sel ? "Pilih pengguna dulu" : needPin ? "Masukkan PIN" : "Tidak perlu PIN"} value={pin}
            onChange={(e) => { setPin(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
          {needPin && (
            <button type="button" aria-label={show ? "Sembunyikan PIN" : "Tampilkan PIN"} aria-pressed={show} onClick={() => setShow(!show)} className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-mut hover:text-tx">
              <svg viewBox="0 0 24 24" aria-hidden="true" className={SVG} strokeLinecap="round" strokeLinejoin="round">{show ? <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4.2 9.5 6a11.6 11.6 0 01-2.6 3.2M6.5 7.6C4.4 9 3 11 2.5 12c1 1.800 4.500 6 9.500 6 1.600 0 3-.4 4.200-1M9.900 9.900a3 3 0 004.200 4.200" /> : <path d="M2.500 12C3.500 10.200 7 6 12 6s8.500 4.200 9.500 6c-1 1.800-4.500 6-9.500 6S3.500 13.800 2.500 12zM12 9a3 3 0 100 6 3 3 0 000-6z" />}</svg>
            </button>
          )}
        </div>
        {err && <div className="al er mt-2.5 mb-0!" role="alert" id="lg-err">{err}</div>}

        <Btn cls="mt-5" id="lg-go" disabled={!ready} onClick={submit}>{busy ? "Memeriksa…" : "Masuk"}</Btn>
      </div>

      {!DEMO && <button type="button" data-act="demo" className="mt-3 min-h-11 w-full cursor-pointer rounded-xl text-[15px] font-semibold text-pri transition hover:bg-pbg" onClick={startDemo}>Coba mode demo</button>}
      {DEMO && <Btn cls="s mt-3" data-act="exit-demo" onClick={exitDemo}>Keluar dari mode demo</Btn>}
      <div className="mut mt-4 text-center">{DEMO ? "Data demo tersimpan di perangkat ini, terpisah dari data asli." : R.db ? "Tersambung ke penyimpanan bersama." : "Mode lokal · data tersimpan di perangkat ini."}</div>
    </div>
  );
}

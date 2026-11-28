import { useEffect, useState } from "react";
import type { Role } from "../lib/types.ts";
import { ROLE } from "../domain/config.ts";
import { identity } from "../domain/derive.ts";
import { D, DEMO, R, S, emit, isWide, setNav } from "../store/state.ts";
import { ini } from "../lib/util.ts";
import { exitDemo, resetDemo } from "../store/demo.ts";
import { closeSheet, logout } from "../store/rack.ts";
import { UI } from "../store/ui.ts";
import { Btn, run } from "./ui.tsx";
import { RackSheet } from "../features/RackSheet.tsx";
import { AreaSheet, DueSheet, PicSheet, RackCfgSheet } from "../features/settings/Sheets.tsx";

const ICON: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h14V10", mon: "M4 20V10M10 20V4M16 20v-7M22 20H2", rak: "M4 3v18M20 3v18M4 9h16M4 17h16", sel: "M12 3l10 18H2zM12 10v5M12 18v.1",
  adj: "M12 3v12m-5-5l5 5 5-5M4 21h16", data: "M12 16V4m-5 5l5-5 5 5M4 20h16", hist: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 7v5l4 2",
  set: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M18 6a2 2 0 11-4 0 2 2 0 014 0zM10 12a2 2 0 11-4 0 2 2 0 014 0zM20 18a2 2 0 11-4 0 2 2 0 014 0z",
  dash: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
};
export const TABS: Record<Role, [string, string][]> = {
  pic: [["home","Beranda"],["rak","Rak"],["adj","Hasil"],["data","Data"]],
  supervisor: [["mon","Monitor"],["dash","Dashboard"],["sel","Selisih"],["adj","Hasil"],["hist","Riwayat"]],
  admin: [["mon","Monitor"],["dash","Dashboard"],["sel","Selisih"],["adj","Hasil"],["data","Data"],["set","Pengaturan"]],
};
/* lebar kolom isi; header mengikuti agar judul sejajar dengan konten */
export const colw = () => `mx-auto w-full max-w-[720px] ${S.tab === "dash" ? "lg:max-w-5xl" : ""}`;
export function Header() {
  const who = identity(), p = who.p, pend = D.log.filter((e) => !e.s).length;
  const net = DEMO ? "Demo" : !R.db ? (R.connected || !(window as any).claude ? "Mode lokal (hanya di HP ini)" : "Menghubungkan…") : pend ? `${pend} hasil belum terkirim${R.blocked ? " (akun hanya bisa lihat)" : ""}` : "Tersinkron";
  /* layar login punya hero sendiri; bilah atas hanya muncul setelah masuk atau saat menunggu/ditolak */
  const login = !p && !who.wait && !who.block;
  if (login && !DEMO) return null;
  const title = p ? TABS[p.role].find((t) => t[0] === S.tab)?.[1] || "" : "SO Rak WMS";
  return (
    <header id="ab" className="sticky top-[env(safe-area-inset-top,0px)] z-5 border-b border-bd bg-cd/90 backdrop-blur">
      {DEMO && (
        <div id="demobar" className="bg-[#f9ab00] px-4 py-1.5 text-[13px] font-semibold text-[#202124]">
          <div className={`${colw()} flex items-center justify-between gap-2`}>
            <span>MODE DEMO · data contoh</span>
            <span className="flex gap-1.5">
              <button type="button" data-act="reset-demo" className="min-h-9 cursor-pointer rounded-lg bg-black/10 px-3 font-semibold" onClick={() => run(resetDemo)}>Reset</button>
              <button type="button" data-act="exit-demo" className="min-h-9 cursor-pointer rounded-lg bg-black/80 px-3 font-semibold text-white" onClick={exitDemo}>Keluar</button>
            </span>
          </div>
        </div>
      )}
      {!login && (
        <div className={`${colw()} flex min-h-14 items-center justify-between gap-3 px-4 py-2`}>
          <div className="min-w-0">
            <b className="block truncate text-[17px] leading-tight tracking-tight">{title || "Pilih pengguna"}</b>
            <div className="mut truncate">{net}</div>
          </div>
          {p && (
            <div className="flex flex-none items-center gap-2.5">
              <span className="av size-9! bg-pbg text-sm! text-pri" aria-hidden="true">{ini(p.name)}</span>
              <div className="hidden min-w-0 text-right leading-tight sm:block"><b className="block max-w-40 truncate text-sm">{p.name}</b><span className="mut">{ROLE[p.role]}</span></div>
              {!who.locked && <button type="button" className="min-h-10 cursor-pointer rounded-lg border border-bd bg-cd px-3.5 text-sm font-semibold transition hover:bg-bg" onClick={() => run(logout)}>Ganti</button>}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
const IC = "size-5.5 flex-none fill-none stroke-current stroke-[1.75]";
function RailBtn({ label, d, onClick, expanded }: { label: string; d: string; onClick: () => void; expanded: boolean }) {
  return (
    <button type="button" aria-label={label} aria-expanded={expanded} aria-controls="nav-items" data-act="nav-toggle" onClick={onClick} className="grid size-10 flex-none cursor-pointer place-items-center rounded-xl text-mut transition hover:bg-bg hover:text-tx">
      <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </button>
  );
}
/* Sidebar kiri: rail ikon (+label di layar >= sm) yang bisa dilebarkan. Di layar kecil, versi lebar menjadi laci di atas konten. */
export function Nav({ role, badge }: { role: Role; badge: number }) {
  const open = S.nav;
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape" && S.nav && !isWide() && !UI.dlg && !S.sheet) setNav(false); };
    document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f);
  }, []);
  return (
    <>
      {open && <div className="fixed inset-0 z-6 bg-slate-900/30 lg:hidden" aria-hidden="true" onClick={() => setNav(false)} />}
      <nav id="nav" aria-label="Menu utama" className={`fixed inset-y-0 left-0 z-7 flex flex-col border-r border-bd bg-cd pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] transition-[width] duration-200 ${open ? "w-64 shadow-2xl lg:shadow-none" : "w-14 sm:w-20"}`}>
        <div className={`flex h-14 flex-none items-center border-b border-bd ${open ? "justify-between px-3" : "justify-center"}`}>
          {open ? (
            <>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 flex-none place-items-center rounded-xl text-white" aria-hidden="true" style={{ background: "linear-gradient(135deg,#1e3a8a,#2563eb)" }}>
                  <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d={ICON.rak} /></svg>
                </span>
                <b className="truncate text-[15px] tracking-tight">SO Rak WMS</b>
              </div>
              <RailBtn label="Ciutkan menu" d="M15 6l-6 6 6 6" expanded onClick={() => setNav(false)} />
            </>
          ) : <RailBtn label="Buka menu" d="M4 6h16M4 12h16M4 18h16" expanded={false} onClick={() => setNav(true)} />}
        </div>
        <div id="nav-items" className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
          {TABS[role].map(([k, l]) => {
            const on = S.tab === k, b = (k === "home" || k === "mon") && badge > 0;
            return (
              <button type="button" key={k} data-tab={k} aria-label={l} aria-current={on ? "page" : undefined} title={l}
                className={`relative flex w-full cursor-pointer items-center rounded-xl font-medium transition-colors ${open ? "min-h-11 flex-row gap-3 px-3 text-[15px]" : "min-h-11 flex-col justify-center gap-0.5 py-1.5 text-[10px] sm:min-h-14"} ${on ? "bg-pbg font-semibold text-pri" : "text-mut hover:bg-bg hover:text-tx"}`}
                onClick={() => run(() => { S.tab = k; S.msg = ""; if (S.nav && !isWide()) S.nav = false; emit(); })}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d={ICON[k]} /></svg>
                <span className={open ? "truncate" : "sr-only sm:not-sr-only sm:max-w-full sm:truncate sm:leading-tight"}>{l}</span>
                {b && <em className={`min-w-4.5 rounded-full bg-er px-1 text-center text-[11px] leading-[18px] not-italic text-onp ${open ? "ml-auto" : "absolute top-1 right-1.5"}`}>{badge}</em>}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
export function SheetHost() {
  const s = S.sheet; if (!s) return null;
  const key = s.kind === "rack" ? `rack-${s.n}` : s.kind === "area" || s.kind === "rackcfg" ? `${s.kind}-${s.code}` : `${s.kind}-${s.id}`;
  return (
    <div id="sh" className="ov" key={key}>
      <div className="pn" id="shc" role="dialog" aria-modal="true" aria-label="Detail">
        {s.kind === "rack" ? <RackSheet sh={s} /> : s.kind === "pic" ? <PicSheet id={s.id} preset={s.role} /> : s.kind === "area" ? <AreaSheet code={s.code} /> : s.kind === "rackcfg" ? <RackCfgSheet code={s.code} /> : <DueSheet id={s.id} />}
      </div>
    </div>
  );
}
export function SheetHead({ title, sub }: { title: string; sub?: string }) {
  return <div className="r mb-1.5"><div><h1 className="m-0!">{title}</h1>{sub && <div className="mut">{sub}</div>}</div><Btn cls="s sm f0" onClick={closeSheet}>Tutup</Btn></div>;
}
/* Daftar item yang bisa dicari (nama atau kode); hanya 30 baris pertama yang dirender */
function PickList({ list, onPick }: { list: [string, string][]; onPick: (code: string) => void }) {
  const [q, setQ] = useState("");
  const k = q.trim().toLowerCase(), hit = k ? list.filter(([c, n]) => c.toLowerCase().includes(k) || n.toLowerCase().includes(k)) : list;
  return (
    <>
      <input id="pickq" autoFocus type="text" aria-label="Cari nama atau kode item" placeholder="Cari nama atau kode item" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mut mt">{hit.length} item{hit.length > 30 ? " (30 pertama, ketik untuk mempersempit)" : ""}</div>
      <div className="mt max-h-[45vh] overflow-auto" id="picklist">
        {hit.slice(0, 30).map(([c, n]) => (
          <button type="button" key={c} className="rk" data-pick={c} onClick={() => onPick(c)}>
            <span className="min-w-0 flex-1"><b>{n}</b><br /><span className="mut">Kode Item {c}</span></span>
          </button>
        ))}
        {!hit.length && <div className="mut">Tidak ada yang cocok. Ketuk "Ketik kode manual" kalau barangnya belum ada di daftar.</div>}
      </div>
    </>
  );
}
function DialogBody() {
  const d = UI.dlg!, o = d.o;
  const [v, setV] = useState<string>(o.select ? o.select[0]?.[0] ?? "" : "");
  const yes = () => d.done(o.input || o.select ? v : true);
  return (
    <div id="dlg" className="ov dlg">
      <div className="pn" id="dlgc" role="alertdialog" aria-modal="true" aria-label="Konfirmasi">
        <div className="mb-3 whitespace-pre-line">{d.msg}</div>
        {o.pick && <PickList list={o.pick} onPick={(c) => d.done(c)} />}
        {o.input && <input id="dlgi" autoFocus type={o.input} {...(o.input === "password" ? { inputMode: "numeric" as const, autoComplete: "off" } : {})} aria-label="Isian" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); yes(); } }} />}
        {o.select && <select id="dlgi" autoFocus aria-label="Pilihan" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); yes(); } }}>{o.select.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        <div className="r mt">
          {!o.info && <button type="button" className="btn s" data-dlg="no" onClick={() => d.done(null)}>Batal</button>}
          <button type="button" className={`btn ${o.danger ? "dg" : ""}`} data-dlg="yes" autoFocus={!o.input && !o.select && !o.pick} onClick={yes}>{o.ok || "Ya"}</button>
        </div>
      </div>
    </div>
  );
}
export const Dialog = () => (UI.dlg ? <DialogBody key={UI.dlg.n} /> : null);
export const Toast = () => (UI.toast ? <div id="toast" role="status" className="fixed top-[calc(16px+env(safe-area-inset-top,0px))] left-1/2 z-99 w-max max-w-[90%] -translate-x-1/2 rounded-xl bg-tx px-4.5 py-2.5 text-center text-[15px] font-semibold text-bg">{UI.toast}</div> : null);
export function useKeys() {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { if (UI.dlg) UI.dlg.done(null); else if (S.sheet) closeSheet(); } };
    document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f);
  }, []);
}

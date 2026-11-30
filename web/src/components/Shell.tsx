import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { VirtualList } from "./VirtualList.tsx";
import type { Role } from "../lib/types.ts";
import { ROLE } from "../domain/config.ts";
import { identity } from "../domain/derive.ts";
import { D, DEMO, R, S, emit, isWide, setNav } from "../store/state.ts";
import { ini } from "../lib/util.ts";
import { exitDemo, resetDemo } from "../store/demo.ts";
import { closeSheet, logout } from "../store/rack.ts";
import { UI } from "../store/ui.ts";
import { NET } from "../lib/net.ts";
import { Btn, SearchBox, run } from "./ui.tsx";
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
  const net = DEMO ? "Demo" : !NET.online ? (pend ? `Offline · ${pend} hasil menunggu dikirim` : "Offline · data tersimpan di HP") : !R.db ? (R.connected || !(window as any).claude ? "Mode lokal (hanya di HP ini)" : "Menghubungkan…") : pend ? `${pend} hasil belum terkirim${R.blocked ? " (akun hanya bisa lihat)" : ""}` : "Tersinkron";
  /* layar login punya hero sendiri; bilah atas hanya muncul setelah masuk atau saat menunggu/ditolak */
  const login = !p && !who.wait && !who.block;
  if (login && !DEMO) return null;
  const title = p ? TABS[p.role].find((t) => t[0] === S.tab)?.[1] || "" : "SO Rak WMS";
  return (
    <header id="ab" className="sticky top-[env(safe-area-inset-top,0px)] z-5 border-b border-bd bg-white shadow-[0_1px_0_rgba(16,24,40,.02),0_4px_12px_-8px_rgba(16,24,40,.12)]">
      {UI.stale && (
        <div id="stalebar" role="status" className="bg-pbg px-4 py-1.5 text-[13px] font-semibold text-pri">
          <div className={`${colw()} flex items-center justify-between gap-2`}>
            <span>Versi baru aplikasi tersedia.</span>
            <button type="button" data-act="reload" className="min-h-9 cursor-pointer rounded-lg bg-pri px-3 font-semibold text-onp" onClick={() => location.reload()}>Muat ulang</button>
          </div>
        </div>
      )}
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
          <div className="flex min-w-0 items-center gap-1.5">
            {p && (
              <button type="button" data-act="menu" aria-label="Buka menu" onClick={() => setNav(true)} className="-ml-2 grid size-11 flex-none cursor-pointer place-items-center rounded-xl text-tx transition hover:bg-bg md:hidden">
                <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
            )}
            <div className="min-w-0">
              <b className="block truncate text-[17px] leading-tight tracking-tight">{title || "Pilih pengguna"}</b>
              <div className="mut truncate">{net}</div>
            </div>
          </div>
          {p && (
            <div className="flex flex-none items-center gap-2.5">
              <span className="av size-9! bg-pbg text-sm! text-pri" aria-hidden="true">{ini(p.name)}</span>
              <div className="hidden min-w-0 text-right leading-tight sm:block"><b className="block max-w-40 truncate text-sm">{p.name}</b><span className="mut">{ROLE[p.role]}</span></div>
              {!who.locked && <button type="button" className="hidden min-h-10 cursor-pointer sm:block rounded-lg border border-bd bg-cd px-3.5 text-sm font-semibold transition hover:bg-bg" onClick={() => run(logout)}>Ganti</button>}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
const IC = "size-5.5 flex-none fill-none stroke-current stroke-[1.75]";
const MAXBAR = 4; /* bilah bawah di HP maksimal 4 tab utama (sisa ruang untuk tab baru); semua menu ada di drawer lewat tombol ☰ di bilah atas */
function RailBtn({ label, d, onClick, expanded }: { label: string; d: string; onClick: () => void; expanded: boolean }) {
  return (
    <button type="button" aria-label={label} aria-expanded={expanded} aria-controls="nav-items" data-act="nav-toggle" onClick={onClick} className="grid size-10 flex-none cursor-pointer place-items-center rounded-xl text-mut transition hover:bg-bg hover:text-tx">
      <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </button>
  );
}
const go = (k: string) => run(() => { S.tab = k; S.msg = ""; if (S.nav && !isWide()) S.nav = false; emit(); });
const Logo = ({ cls }: { cls: string }) => (
  <span className={`grid flex-none place-items-center rounded-xl text-white ${cls}`} aria-hidden="true" style={{ background: "linear-gradient(135deg,#1e3a8a,#2563eb)" }}>
    <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d={ICON.rak} /></svg>
  </span>
);
/* Menu bergaya AppSheet. HP: bilah tab putih di bawah (maks. 4 tab utama) + drawer menu penuh dari bilah atas (☰). Tablet/desktop: sidebar kiri (rail ikon+label, bisa dilebarkan). Satu elemen <nav>, tampilan dibedakan CSS. */
export function Nav({ role, badge }: { role: Role; badge: number }) {
  const open = S.nav, tabs = TABS[role], who = identity(), p = who.p;
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !UI.dlg && !S.sheet && S.nav && !isWide()) setNav(false); };
    document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f);
  }, []);
  const badgeOf = (k: string) => (k === "home" || k === "mon") && badge > 0 ? badge : 0;
  return (
    <>
      {open && <div className="fixed inset-0 z-6 hidden bg-slate-900/30 md:block lg:hidden" aria-hidden="true" onClick={() => setNav(false)} />}
      <nav id="nav" aria-label="Menu utama" className={`fixed inset-x-0 bottom-0 z-7 flex flex-row border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] shadow-[0_-2px_10px_rgba(15,23,42,.08)] md:border-bd md:bg-cd md:inset-x-auto md:inset-y-0 md:left-0 md:flex-col md:border-t-0 md:border-r md:pt-[env(safe-area-inset-top,0px)] md:pr-0 md:shadow-none md:transition-[width] md:duration-200 ${open ? "md:w-64 md:shadow-2xl lg:shadow-none" : "md:w-24"}`}>
        <div className={`hidden h-14 flex-none items-center border-b border-bd md:flex ${open ? "justify-between px-3" : "justify-center"}`}>
          {open ? (
            <>
              <div className="flex min-w-0 items-center gap-2.5"><Logo cls="size-9" /><b className="truncate text-[15px] tracking-tight">SO Rak WMS</b></div>
              <RailBtn label="Ciutkan menu" d="M15 6l-6 6 6 6" expanded onClick={() => setNav(false)} />
            </>
          ) : <RailBtn label="Buka menu" d="M4 6h16M4 12h16M4 18h16" expanded={false} onClick={() => setNav(true)} />}
        </div>
        <div id="nav-items" className="flex w-full flex-1 flex-row items-stretch md:flex-col md:gap-1 md:overflow-y-auto md:p-2">
          {tabs.map(([k, l], i) => {
            const on = S.tab === k, b = badgeOf(k), hide = i >= MAXBAR;
            return (
              <button type="button" key={k} data-tab={k} aria-label={l} aria-current={on ? "page" : undefined} title={l}
                className={`relative min-w-0 cursor-pointer select-none items-center justify-center font-medium transition-colors ${hide ? "hidden md:flex" : "flex"} min-h-16 flex-1 flex-col gap-1 px-1 text-[11px] md:min-h-14 md:flex-none md:rounded-xl md:text-[10px] ${open ? "md:min-h-11 md:w-full md:flex-row md:justify-start md:gap-3 md:px-3 md:text-[15px]" : "md:w-full md:gap-0.5 md:py-1.5"} ${on ? "font-semibold text-[#2563eb] md:text-pri md:bg-pbg" : "text-slate-500 md:text-mut md:hover:bg-bg md:hover:text-tx"}`}
                onClick={() => go(k)}>
                <span className="relative grid h-8 w-16 flex-none place-items-center md:h-auto md:w-auto">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d={ICON[k]} /></svg>
                  {b > 0 && <em className="absolute -top-0.5 right-2 min-w-4.5 rounded-full bg-er px-1 text-center text-[11px] leading-4.5 not-italic text-onp md:hidden">{b}</em>}
                </span>
                {on && <i aria-hidden="true" className="absolute inset-x-0 top-0 mx-auto h-[3px] w-10 rounded-b-full bg-[#2563eb] md:hidden" />}
                <span className={`max-w-full truncate leading-tight ${open ? "md:flex-1 md:text-left" : ""}`}>{l}</span>
                {b > 0 && <em className={`hidden min-w-4.5 rounded-full bg-er px-1 text-center text-[11px] leading-4.5 not-italic text-onp md:block ${open ? "md:ml-auto" : "md:absolute md:top-1 md:right-1.5"}`}>{b}</em>}
              </button>
            );
          })}
        </div>
      </nav>
      {open && (
        <div id="drawer" className="fixed inset-0 z-9 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="drb absolute inset-0 bg-slate-900/40" onClick={() => setNav(false)} />
          <aside className="drw absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col bg-white pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] shadow-2xl">
            <div className="flex h-14 flex-none items-center justify-between border-b border-bd px-4">
              <div className="flex min-w-0 items-center gap-2.5"><Logo cls="size-9" /><b className="truncate text-[17px] tracking-tight">SO Rak WMS</b></div>
              <button type="button" data-act="menu-close" aria-label="Tutup menu" onClick={() => setNav(false)} className="grid size-10 cursor-pointer place-items-center rounded-xl text-mut hover:bg-bg hover:text-tx">
                <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            {p && (
              <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-bd bg-[#f8f9fc] p-3">
                <span className="av bg-pbg text-pri" aria-hidden="true">{ini(p.name)}</span>
                <div className="min-w-0 leading-tight"><b className="block truncate">{p.name}</b><span className="mut">{ROLE[p.role]}</span></div>
              </div>
            )}
            <div className="mt-3 flex-1 overflow-y-auto px-3 pb-3">
              <div className="mb-1 px-3 text-xs font-semibold tracking-wide text-mut uppercase">Menu</div>
              {tabs.map(([k, l]) => {
                const on = S.tab === k, b = badgeOf(k);
                return (
                  <button type="button" key={k} data-tab={k} aria-current={on ? "page" : undefined} onClick={() => go(k)}
                    className={`relative mb-0.5 flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-xl px-3 text-left text-[15px] font-medium transition-colors ${on ? "bg-pbg font-semibold text-[#2563eb]" : "text-tx hover:bg-bg"}`}>
                    {on && <i aria-hidden="true" className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-[#2563eb]" />}
                    <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d={ICON[k]} /></svg>
                    <span className="flex-1">{l}</span>
                    {b > 0 && <em className="min-w-5 rounded-full bg-er px-1.5 text-center text-xs leading-5 not-italic text-onp">{b}</em>}
                  </button>
                );
              })}
            </div>
            {p && !who.locked && (
              <div className="flex-none border-t border-bd p-3">
                <button type="button" data-act="switch-user" onClick={() => { setNav(false); run(logout); }} className="flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-xl px-3 text-left text-[15px] font-medium text-tx hover:bg-bg">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className={IC} strokeLinecap="round" strokeLinejoin="round"><path d="M16 17l5-5-5-5M21 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7" /></svg>
                  Ganti pengguna
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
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
/* Daftar item yang bisa dicari (nama atau kode). Penyaringan memakai indeks + useDeferredValue; daftar divirtualisasi, jadi ribuan item tetap ringan */
function PickList({ list, onPick }: { list: [string, string][]; onPick: (code: string) => void }) {
  const [q, setQ] = useState(""), dq = useDeferredValue(q); /* tanpa jeda tetap: penyaringan berindeks murah; React menunda render daftar bila pengguna masih mengetik */
  const low = useMemo(() => list.map(([c, n]) => (c + "\n" + n).toLowerCase()), [list]); /* indeks huruf kecil: sekali per daftar, bukan per ketikan */
  const k = dq.trim().toLowerCase(), hit = useMemo(() => (k ? list.filter((_, i) => low[i].includes(k)) : list), [list, low, k]);
  return (
    <>
      <SearchBox id="pickq" autoFocus label="Cari nama atau kode item" placeholder="Cari nama atau kode item" value={q} onChange={setQ} />
      <div className="mut mt">{hit.length} item</div>
      <div className="mt max-h-[45vh] overflow-auto" id="picklist">
        <VirtualList items={hit} keyOf={([c]) => c} est={64} overscan={300} row={([c, n]) => (
          <button type="button" className="rk" data-pick={c} onClick={() => onPick(c)}>
            <span className="min-w-0 flex-1"><b>{n}</b><br /><span className="mut">Kode Item {c}</span></span>
          </button>
        )} />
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

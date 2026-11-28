import { useEffect, useState } from "react";
import type { Role } from "../lib/types.ts";
import { ROLE } from "../domain/config.ts";
import { identity } from "../domain/derive.ts";
import { D, DEMO, R, S, emit } from "../store/state.ts";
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
export function Header() {
  const who = identity(), p = who.p, pend = D.log.filter((e) => !e.s).length;
  const net = DEMO ? "Demo" : !R.db ? (R.connected || !(window as any).claude ? "Mode lokal (hanya di HP ini)" : "Menghubungkan…") : pend ? `${pend} hasil belum terkirim${R.blocked ? " (akun hanya bisa lihat)" : ""}` : "Tersinkron";
  /* layar login punya hero sendiri; bilah biru hanya muncul setelah masuk atau saat menunggu/ditolak */
  const login = !p && !who.wait && !who.block;
  if (login && !DEMO) return null;
  return (
    <header id="ab" className="sticky top-[env(safe-area-inset-top,0px)] z-5 bg-hd text-white">
      {DEMO && (
        <div id="demobar" className="bg-[#f9ab00] px-4 py-1.5 text-[13px] font-semibold text-[#202124]">
          <div className="mx-auto flex max-w-[720px] items-center justify-between gap-2">
            <span>MODE DEMO · data contoh</span>
            <span className="flex gap-1.5">
              <button type="button" data-act="reset-demo" className="min-h-9 cursor-pointer rounded-lg bg-black/10 px-3 font-semibold" onClick={() => run(resetDemo)}>Reset</button>
              <button type="button" data-act="exit-demo" className="min-h-9 cursor-pointer rounded-lg bg-black/80 px-3 font-semibold text-white" onClick={exitDemo}>Keluar</button>
            </span>
          </div>
        </div>
      )}
      {!login && (
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0"><div className="text-[13px] opacity-85">SO Rak WMS · {net}</div><b className="text-lg">{p ? `${p.name} · ${ROLE[p.role]}` : "Pilih pengguna"}</b></div>
          {p && !who.locked && <button type="button" className="min-h-11 cursor-pointer rounded-[10px] bg-white/20 px-4 py-2 font-semibold" onClick={() => run(logout)}>Ganti</button>}
        </div>
      )}
    </header>
  );
}
export function Nav({ role, badge }: { role: Role; badge: number }) {
  return (
    <nav id="nav" aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-5 flex border-t border-bd bg-cd pb-[env(safe-area-inset-bottom,0px)]">
      {TABS[role].map(([k, l]) => (
        <button type="button" key={k} data-tab={k} className={`relative min-h-15 min-w-0 flex-1 cursor-pointer px-0.5 py-2 text-[11px] font-semibold sm:text-xs ${S.tab === k ? "text-pri shadow-[inset_0_3px_0_var(--pri)]" : "text-mut"}`}
          onClick={() => run(() => { S.tab = k; S.msg = ""; emit(); })}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="mx-auto mb-0.5 size-5.5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[k]} /></svg>
          {l}
          {(k === "home" || k === "mon") && badge > 0 && <em className="absolute top-1 left-[calc(50%+6px)] min-w-4.5 rounded-full bg-er px-1 text-[11px] not-italic text-onp">{badge}</em>}
        </button>
      ))}
    </nav>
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

import { useRef, type ReactNode } from "react";
import type { Alert, Eval } from "../lib/types.ts";
import { ST } from "../domain/config.ts";
import { XLSX_MSG } from "../store/files.ts";
import { toast } from "../store/ui.ts";

/* Kunci aksi: cegah ketuk ganda selama aksi async berjalan */
let working = false;
export async function run(f: () => unknown) {
  if (working) return; working = true;
  try { await f(); } catch (e: any) { console.error(e); toast(e && e.xlsx ? XLSX_MSG : "Terjadi kesalahan. Coba lagi."); } finally { working = false; }
}
export function Btn({ onClick, cls = "", children, ...p }: { onClick: () => unknown; cls?: string; children?: ReactNode; [k: string]: any }) {
  return <button type="button" className={`btn ${cls}`} {...p} onClick={() => run(onClick)}>{children}</button>;
}
export function Chip({ on, onClick, children }: { on: boolean; onClick: () => unknown; children?: ReactNode; key?: string }) {
  return <button type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => run(onClick)}>{children}</button>;
}
export const Pill = ({ r }: { r: Pick<Eval, "st" | "late"> }) => <span className={`tg ${ST[r.st][1]}`}>{ST[r.st][0]}{r.st === "ok" && r.late ? " (terlambat)" : ""}</span>;
export const Bar = ({ a, b }: { a: number; b: number }) => <div className="bar"><i style={{ width: `${b ? Math.min(100, Math.round((a / b) * 100)) : 0}%` }} /></div>;
export const Stats = ({ items }: { items: [ReactNode, string][] }) => <div className="gr">{items.map(([v, l]) => <div key={l}><b>{v}</b><span className="mut">{l}</span></div>)}</div>;
export function Alerts({ list }: { list: Alert[] }) {
  const one = (a: Alert) => <div key={a.k} className={`al ${a.lvl}`}>{a.text}</div>;
  return <>{list.slice(0, 3).map(one)}{list.length > 3 && <details className="cd"><summary>{list.length - 3} peringatan lain</summary><div className="mt">{list.slice(3).map(one)}</div></details>}</>;
}
export const Options = ({ list }: { list: [string | number, string][] }) => <>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</>;

/* ---- Filter: satu set komponen supaya semua toolbar filter seragam (gaya di index.css: .fb .seg .fchips .fs .fi) ---- */
/* Toolbar filter. bare = tanpa kartu (mis. pemilih tampilan di atas halaman). */
export const FilterBar = ({ children, bare = false, label = "Filter" }: { children?: ReactNode; bare?: boolean; label?: string }) =>
  <div className={`fb ${bare ? "bare" : ""}`} role="group" aria-label={label}>{children}</div>;
/* Pilihan tunggal untuk 2–4 opsi pendek (mis. Belum SO / Semua). Tombol dengan aria-pressed, sama seperti Chip. */
export function Seg({ value, options, onChange, label }: { value: string; options: [string, ReactNode][]; onChange: (v: string) => unknown; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button type="button" key={v} aria-pressed={value === v} onClick={() => run(() => onChange(v))}>{l}</button>)}</div>;
}
/* Baris chip untuk opsi banyak: satu baris yang bisa digeser di HP, membungkus di layar lebar. */
export const ChipRow = ({ children, label, cls = "" }: { children?: ReactNode; label: string; cls?: string }) =>
  <div className={`fchips ${cls}`} role="group" aria-label={label}>{children}</div>;
/* Dropdown filter. list[0] adalah opsi "semua" (nilai ""); saat nilainya dipilih, kontrol diberi penanda aktif. */
export const FilterSelect = ({ value, onChange, label, list, id }: { value: string; onChange: (v: string) => void; label: string; list: [string | number, string][]; id?: string }) =>
  <select id={id} className="fs" aria-label={label} data-on={value !== ""} value={value} onChange={(e) => onChange(e.target.value)}><Options list={list} /></select>;
/* Kotak cari dengan ikon dan tombol hapus. Tanpa label → pakai <label htmlFor={id}> dari luar. */
export function SearchBox({ id, value, onChange, placeholder, label, autoFocus }: { id?: string; value: string; onChange: (v: string) => void; placeholder: string; label?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`fi ${value !== "" ? "has" : ""}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input ref={ref} id={id} type="text" autoFocus={autoFocus} autoComplete="off" spellCheck={false} enterKeyHint="search" placeholder={placeholder} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      {value !== "" && <button type="button" aria-label="Hapus pencarian" onClick={() => { onChange(""); ref.current?.focus(); }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>}
    </div>
  );
}
export const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; key?: string }) =>
  <label className="ck"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;

import type { ReactNode } from "react";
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
export const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; key?: string }) =>
  <label className="ck"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;

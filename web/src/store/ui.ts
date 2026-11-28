/* Toast dan dialog konfirmasi */
import { emit } from "./state.ts";

export interface AskOpts { input?: "text" | "password"; select?: [string, string][]; info?: boolean; ok?: string; danger?: boolean }
export const UI = { toast: "", dlg: null as null | { n: number; msg: string; o: AskOpts; done: (v: string | boolean | null) => void } };
let toastT: ReturnType<typeof setTimeout> | undefined, seq = 0;
export function toast(m: string) { UI.toast = m; clearTimeout(toastT); toastT = setTimeout(() => { UI.toast = ""; emit(); }, 3200); emit(); }
export function ask(msg: string, o: AskOpts = {}): Promise<any> {
  return new Promise((res) => {
    UI.dlg?.done(null);
    UI.dlg = { n: ++seq, msg, o, done: (v) => { UI.dlg = null; emit(); res(v); } };
    emit();
  });
}
export const info = (m: string) => ask(m, { info: true, ok: "Mengerti" });

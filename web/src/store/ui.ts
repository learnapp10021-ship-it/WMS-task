/* Toast dan dialog konfirmasi */
import { repaint } from "./state.ts";

/* pick: daftar [kode, nama] yang bisa dicari; mengetuk satu baris menutup dialog dengan kodenya. Tombol ok menutup dengan true (mis. "ketik manual"). */
export interface AskOpts { input?: "text" | "password"; select?: [string, string][]; pick?: [string, string][]; info?: boolean; ok?: string; danger?: boolean }
export const UI = { toast: "", dlg: null as null | { n: number; msg: string; o: AskOpts; done: (v: string | boolean | null) => void } };
let toastT: ReturnType<typeof setTimeout> | undefined, seq = 0;
export function toast(m: string) { UI.toast = m; clearTimeout(toastT); toastT = setTimeout(() => { UI.toast = ""; repaint(); }, 3200); repaint(); }
export function ask(msg: string, o: AskOpts = {}): Promise<any> {
  return new Promise((res) => {
    UI.dlg?.done(null);
    UI.dlg = { n: ++seq, msg, o, done: (v) => { UI.dlg = null; repaint(); res(v); } };
    repaint();
  });
}
export const info = (m: string) => ask(m, { info: true, ok: "Mengerti" });

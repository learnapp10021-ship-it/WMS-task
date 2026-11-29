/* Excel (SheetJS dari CDN) dan unduhan */
import { HEAD, NM, build, type AdjFile } from "../domain/adjust.ts";
import { dq, entries, me, pname, role } from "../domain/derive.ts";
import { today } from "../lib/util.ts";
import { D, R, S } from "./state.ts";
import { toast } from "./ui.ts";

export const xlsx = (): any => (globalThis as any).XLSX;
export const XLSX_MSG = "Library Excel belum termuat. Periksa koneksi internet, lalu muat ulang halaman.";
const MIME: Record<string, string> = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", json: "application/json" };
/* script Excel dimuat dengan defer supaya tampilan tidak menunggunya, jadi pengguna bisa lebih cepat daripada library-nya */
const stillLoading = () => !xlsx() && document.readyState !== "complete";
export const xlsxReady = () => new Promise<void>((done) => { if (!stillLoading()) done(); else { window.addEventListener("load", () => done(), { once: true }); setTimeout(done, 15000); } });
function needXlsx() { if (!xlsx()) { const e: any = new Error(stillLoading() ? "Library Excel masih dimuat. Coba lagi sebentar lagi." : XLSX_MSG); e.xlsx = true; throw e; } }
export function sheetFile(head: string[], rows: unknown[][], name: string, adj?: boolean) {
  needXlsx(); const X = xlsx(), ws = X.utils.aoa_to_sheet([head, ...rows]);
  if (adj) rows.forEach((_, i) => { const a = ws["A" + (i + 2)]; if (a) a.z = "yyyy\\-mm\\-dd;@"; const e = ws["E" + (i + 2)]; if (e && e.t === "n") e.z = "0"; });
  ws["!cols"] = head.map((_, i) => ({ wch: adj ? [12, 8, 10, 12, 18, 22, 8, 14][i] : 18 }));
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, name); return X.write(wb, { bookType: "xlsx", type: "array" });
}
/* di luar host Claude (R.dl tidak ada): unduh lewat Blob + anchor; berjalan sinkron */
function browserSave(filename: string, data: any) {
  const ext = filename.split(".").pop()!.toLowerCase(), url = URL.createObjectURL(new Blob([data], { type: MIME[ext] || "application/octet-stream" })), a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener"; a.style.display = "none"; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000); toast("File diunduh");
}
export async function saveFile(filename: string, data: any) {
  if (!R.dl) { try { browserSave(filename, data); } catch (e) { console.error(e); toast("Gagal menyimpan file"); } return; }
  try { await R.dl.save({ filename, data }); toast("File siap"); } catch (e: any) { if (e && e.code !== "declined") toast("Gagal menyimpan file"); }
}
export function dlAdj(k: AdjFile) { const a = build()[k]; if (!a.length) return; const who = role() === "pic" ? me()!.name : pname(S.hpic) || "semua"; return saveFile(`${NM[k]}_${who.replace(/[^\w]+/g, "")}_${today()}.xlsx`, sheetFile(HEAD, a, "Area Rak", true)); }
/* teks tab-separated; mengembalikan null bila sudah tersalin, atau teks untuk disalin manual */
export async function copyAdj(k: AdjFile): Promise<string | null> {
  const a = build()[k], tx = [HEAD, ...a.map((r) => { const c = r.slice(); c[0] = today(); return c; })].map((r) => r.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(tx); toast("Tersalin"); return null; } catch { toast("Tekan lama lalu Salin"); return tx; }
}
export const histList = () => (R.db ? R.hist : D.hist);
export function dlWork() {
  const rows = entries().map((e) => [new Date(e.t).toLocaleString("id-ID"), e.rack, e.area, pname(e.pic) || e.name, e.a === "batal" ? "Batal" : "Selesai", e.a === "batal" ? "" : e.type, e.a === "batal" ? "" : dq(e)]);
  return saveFile(`riwayat_so_${today()}.xlsx`, sheetFile(["Waktu","Rak","Area","PIC","Aksi","Tipe koreksi","Selisih pcs"], rows, "Pekerjaan"));
}
export function dlHist() { return saveFile(`riwayat_pengaturan_${today()}.xlsx`, sheetFile(["Waktu","Oleh","Bagian","Perubahan"], histList().map((x) => [new Date(x.t).toLocaleString("id-ID"), x.by, x.sec, x.text]), "Perubahan")); }

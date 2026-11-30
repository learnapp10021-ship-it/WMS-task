/* Excel (SheetJS dari CDN) dan unduhan */
import { HEAD, NM, build, type AdjFile } from "../domain/adjust.ts";
import { dq, entries, me, pname, role } from "../domain/derive.ts";
import { today } from "../lib/util.ts";
import { isOutdated } from "../lib/version.ts";
import { D, R, S, emit } from "./state.ts";
import { UI, ask, toast } from "./ui.ts";

export const xlsx = (): any => (globalThis as any).XLSX;
export const XLSX_MSG = "Library Excel belum termuat. Periksa koneksi internet, lalu coba lagi.";
/* SheetJS (±900 KB) dimuat saat dibutuhkan, bukan di <head> (dulu memblokir render awal). Dicoba 2x; hasilnya di-cache oleh browser. */
const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
let xlP: Promise<any> | null = null;
export function loadXlsx(): Promise<any> {
  if (xlsx()) return Promise.resolve(xlsx()); if (xlP) return xlP;
  const once = () => new Promise<any>((ok, no) => { const s = document.createElement("script"); s.src = XLSX_URL; s.async = true; s.onload = () => (xlsx() ? ok(xlsx()) : no(new Error("xlsx"))); s.onerror = () => { s.remove(); no(new Error("xlsx")); }; document.head.appendChild(s); });
  return (xlP = once().catch(() => new Promise((r) => setTimeout(r, 1500)).then(once)).catch(() => { xlP = null; const e: any = new Error(XLSX_MSG); e.xlsx = true; throw e; }));
}
/* panggil saat halaman yang akan mengunduh/mengimpor Excel dibuka, agar library sudah siap saat tombol diketuk */
export function warmXlsx() { if (xlsx() || xlP) return; const f = (globalThis as any).requestIdleCallback || ((g: () => void) => setTimeout(g, 800)); f(() => { loadXlsx().catch(() => {}); }); }
const MIME: Record<string, string> = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", json: "application/json" };
export async function sheetFile(head: string[], rows: unknown[][], name: string, adj?: boolean) {
  const X = await loadXlsx(), ws = X.utils.aoa_to_sheet([head, ...rows]);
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
/* Berkas adjustment hanya boleh dibuat dari versi aplikasi terbaru: logikanya bisa berubah (mis. Qty file NOL). Gagal cek (offline) = lanjut. */
async function freshOrReload(): Promise<boolean> {
  if (!(await isOutdated())) return true;
  UI.stale = true; emit();
  if (await ask("Ada versi baru aplikasi. Berkas adjustment dari versi lama bisa salah, jadi tidak dibuat. Muat ulang sekarang?", { ok: "Muat ulang" })) location.reload();
  return false;
}
export async function dlAdj(k: AdjFile) { if (!(await freshOrReload())) return; const a = build()[k]; if (!a.length) return; const who = role() === "pic" ? me()!.name : pname(S.hpic) || "semua"; return saveFile(`${NM[k]}_${who.replace(/[^\w]+/g, "")}_${today()}.xlsx`, await sheetFile(HEAD, a, "Area Rak", true)); }
/* teks tab-separated; mengembalikan null bila sudah tersalin, atau teks untuk disalin manual */
export async function copyAdj(k: AdjFile): Promise<string | null> {
  if (!(await freshOrReload())) return null;
  const a = build()[k], tx = [HEAD, ...a.map((r) => { const c = r.slice(); c[0] = today(); return c; })].map((r) => r.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(tx); toast("Tersalin"); return null; } catch { toast("Tekan lama lalu Salin"); return tx; }
}
export const histList = () => (R.db ? R.hist : D.hist);
export async function dlWork() {
  const rows = entries().map((e) => [new Date(e.t).toLocaleString("id-ID"), e.rack, e.area, pname(e.pic) || e.name, e.a === "batal" ? "Batal" : "Selesai", e.a === "batal" ? "" : e.type, e.a === "batal" ? "" : dq(e)]);
  return saveFile(`riwayat_so_${today()}.xlsx`, await sheetFile(["Waktu","Rak","Area","PIC","Aksi","Tipe koreksi","Selisih pcs"], rows, "Pekerjaan"));
}
export async function dlHist() { return saveFile(`riwayat_pengaturan_${today()}.xlsx`, await sheetFile(["Waktu","Oleh","Bagian","Perubahan"], histList().map((x) => [new Date(x.t).toLocaleString("id-ID"), x.by, x.sec, x.text]), "Perubahan")); }

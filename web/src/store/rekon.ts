/* Rekonsiliasi Pra RO ↔ file pembanding: status layar (di memori), baca file, hitung, unduh hasil. */
import { type BTable, type RA, type RX, type RekonResult, analisa, findElsewhere, normKey, readB, rekon, toB } from "../domain/rekon.ts";
import { PRO } from "./pro.ts";
import { XLSX_MSG, loadXlsx, saveFile, sheetFile } from "./files.ts";
import { notify } from "./ui.ts";
import { repaint } from "./state.ts";
import { today } from "../lib/util.ts";

export type By = "no" | "ro" | "ref";
export const RK = { T: null as BTable | null, fn: "", kc: -1, ic: -1, qc: -1, dc: -1, uc: -1, by: "no" as By, f: "all" as "all" | "ok" | "qd" | "idf" | "no" | "of", q: "", lim: 60 };
export const BYL: Record<By, string> = { no: "No. Pra RO", ro: "No. RO", ref: "No. Ref EAM" };
export function resetRekon() { Object.assign(RK, { T: null, fn: "", kc: -1, ic: -1, qc: -1, dc: -1, uc: -1, f: "all", q: "", lim: 60 }); repaint(); }
export function loadRekon(f?: File) {
  if (!f) return; const gagal = (m: string) => notify("er", "File tidak bisa dipakai", { detail: m, key: "rekon" });
  const rd = new FileReader(); rd.onerror = () => gagal("File tidak bisa dibaca.");
  loadXlsx().then((X) => {
    rd.onload = (e) => {
      try {
        const w = X.read(e.target!.result, { type: "array" }), T = readB(X.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { header: 1, defval: "", raw: false }));
        if (!T || !T.rows.length) return gagal("Judul kolom (nomor, kode item, qty) tidak ditemukan. Pastikan file punya baris judul.");
        Object.assign(RK, { T, fn: f.name, kc: T.kc, ic: T.ic, qc: T.qc, dc: T.dc, uc: T.uc, f: "all", q: "", lim: 60 }); repaint();
        if (T.kc < 0) notify("wa", "Pilih kolom nomor", { detail: "Kolom nomor dokumen belum terdeteksi. Pilih manual di bawah.", key: "rekon" });
      } catch { gagal("File tidak bisa dibaca. Pakai .xls, .xlsx, atau .csv."); }
    };
    rd.readAsArrayBuffer(f);
  }, () => gagal(XLSX_MSG));
}
export const keyOf = (p: { no: string; ro: string; ref: string }, by: By) => (by === "no" ? p.no : by === "ro" ? p.ro : p.ref);
export function buildA(by: By): RA[] {
  return PRO.list.flatMap((p) => { const key = keyOf(p, by); return key ? p.items.map((i) => ({ key, kode: i.kode, nama: i.nama, qty: i.qty || null, ref: p.no })) : []; });
}
export function runRekon(): RekonResult | null {
  const T = RK.T; if (!T || RK.kc < 0) return null; const A = buildA(RK.by); if (!A.length) return null;
  const keys = new Set(A.map((a) => normKey(a.key)));
  return rekon(A, toB(T, RK), { elsewhere: findElsewhere(T, RK.kc, keys) });
}
export async function dlRekon(r: RekonResult) {
  const st = (x: RX) => (x.k === "no" ? "Belum ada di pembanding" : x.k === "of" ? "Hanya di pembanding" : x.qd ? "Qty beda" : x.idf ? "Kode item beda" : "Cocok");
  const all = [...r.ok, ...r.no, ...r.of];
  const rows = all.map((x) => [x.key, x.a?.ref && x.a.ref !== x.key ? x.a.ref : "", x.a?.kode || x.ci, x.a?.nama || "", x.q1 ?? "", x.q2 ?? "", x.q1 != null && x.q2 != null ? x.q2 - x.q1 : "", st(x), analisa(x).join(" | ")]);
  try { await saveFile(`rekonsiliasi_pra_ro_${today()}.xlsx`, await sheetFile(["Nomor", "Pra RO", "Kode Item", "Nama Item", "Qty aplikasi", "Qty pembanding", "Selisih", "Status", "Analisa"], rows, "Rekonsiliasi")); }
  catch { notify("er", "Gagal membuat file", { detail: XLSX_MSG, key: "rekon" }); }
}

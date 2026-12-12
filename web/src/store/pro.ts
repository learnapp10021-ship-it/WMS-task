/* Pra RO: penyimpanan di perangkat (kunci terpisah dari data SO, jadi tidak ikut tersinkron atau terhapus oleh data SO), impor, input manual, unduh. */
import { me } from "../domain/derive.ts";
import { type Pro, type ProItem, isDone, mergePro, parsePro, sortPro } from "../domain/pro.ts";
import { DEMO, R, S, repaint } from "./state.ts";
import { ask, notify } from "./ui.ts";
import { XLSX_MSG, loadXlsx, saveFile, sheetFile } from "./files.ts";
import { today } from "../lib/util.ts";

const KEY = DEMO ? "so_pro_demo_v1" : "so_pro_v1";
export const PRO = { list: [] as Pro[], f: "" as string, q: "", od: false };
/* Pra RO yang dihapus: tabel bersama tidak mengizinkan hapus, jadi dicatat sebagai "nisan" (no → waktu hapus) dan dikirim sebagai dokumen del:true */
let GONE: Record<string, string> = {};
export function loadPro() {
  try { const x = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(x)) PRO.list = x; else if (x && Array.isArray(x.list)) { PRO.list = x.list; GONE = x.gone || {}; } } catch { /* data rusak: mulai kosong */ }
  if (DEMO && !PRO.list.length) { PRO.list = demoPro(); savePro(); }
}
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify({ list: PRO.list, gone: GONE })); } catch { notify("er", "Penyimpanan HP penuh", { detail: "Pra RO tidak tersimpan. Hapus data lama atau kosongkan ruang.", key: "pro" }); } }
function savePro() { saveLocal(); pushPending(); }

/* ---- data bersama (Supabase, tabel so_docs, koleksi so_pro): sama seperti data SO, hanya aktif bila "sync": true dan sudah masuk.
   Satu dokumen per Pra RO; yang terbaru (kolom upd) menang. Perubahan saat offline dikirim begitu tersambung lagi. ---- */
const pid = (no: string) => no.replace(/[^A-Za-z0-9_.-]/g, (c) => "_" + c.charCodeAt(0).toString(16)).slice(0, 160);
const known = new Map<string, string>(); /* no → upd yang sudah ada di data bersama */
export const proCloud = () => !!(R.sync.on && R.db && !DEMO);
function push(no: string, doc: object, upd: string) {
  if (!proCloud() || known.get(no) === upd) return;
  known.set(no, upd); /* cegah kirim ganda; dikembalikan bila gagal */
  Promise.resolve().then(() => R.db.doc("so_pro/" + pid(no)).set(doc)).catch(() => { if (known.get(no) === upd) known.delete(no); });
}
export function pushPending() { if (!proCloud()) return; PRO.list.forEach((p) => push(p.no, p, p.upd)); Object.entries(GONE).forEach(([no, t]) => push(no, { no, del: true, upd: t }, t)); }
export function listenPro(db: any) {
  db.collection("so_pro").onSnapshot((s: any) => {
    const m = new Map(PRO.list.map((p) => [p.no, p])); let changed = false;
    s.docs.forEach((d: any) => {
      const r = d.data(); if (!r || !r.no) return; known.set(r.no, r.upd);
      const l = m.get(r.no), g = GONE[r.no];
      if (r.del) { if (l && l.upd <= r.upd) { m.delete(r.no); changed = true; } if (!g || g < r.upd) { GONE[r.no] = r.upd; changed = true; } return; }
      if (g && g >= r.upd) return; /* sudah dihapus di sini setelah versi itu */
      if (!l || l.upd < r.upd) { m.set(r.no, r); if (g) delete GONE[r.no]; changed = true; }
    });
    if (changed) { PRO.list = [...m.values()]; saveLocal(); }
    pushPending(); repaint();
  }, () => {});
  setInterval(() => { if (proCloud() && R.sync.state === "ok") pushPending(); }, 20000);
}
const by = () => me()?.name || "Admin";
export const proOf = (no: string) => PRO.list.find((p) => p.no === no);
const nowIso = () => new Date().toISOString();

export function openPro(no: string) { S.sheet = { kind: "pro", id: no }; repaint(); }

export function importPro(f?: File) {
  if (!f) return;
  notify("load", "Memproses file…", { detail: f.name, key: "pro" });
  const gagal = (m: string) => notify("er", "Import gagal", { detail: m, key: "pro" });
  const rd = new FileReader(); rd.onerror = () => gagal("File tidak bisa dibaca.");
  loadXlsx().then((X) => {
    rd.onload = (e) => {
      try {
        const w = X.read(e.target!.result, { type: "array" }), rows = X.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { header: 1, defval: "", raw: false });
        const r = parsePro(rows as unknown[][]); if (r.err) return gagal(r.err);
        const { list, stat } = mergePro(PRO.list, r.list, by()); PRO.list = list; savePro(); repaint();
        notify(stat.berubah ? "wa" : "ok", "Import Pra RO selesai", { detail: `${stat.baru} baru · ${stat.berubah} status berubah · ${stat.sama} tetap`, key: "pro" });
      } catch { gagal("File tidak bisa dibaca. Pakai file Report Pra RO (.xls, .xlsx, atau .csv)."); }
    };
    rd.readAsArrayBuffer(f);
  }, () => gagal(XLSX_MSG));
}

export interface ProForm { no: string; src: string; dept: string; pemohon: string; butuh: string; ket: string; prog: string; ro: string; items: ProItem[]; note: string }
/* simpan input manual (baru) atau perubahan (ubah). Mengembalikan pesan kesalahan, atau "" bila berhasil. */
export function savePraRO(oldNo: string, v: ProForm): string {
  const no = v.no.trim(); if (!no) return "No. Pra RO wajib diisi.";
  if (no !== oldNo && proOf(no)) return `No. Pra RO ${no} sudah ada.`;
  if (!v.prog) return "Pilih status.";
  const t = nowIso(), o = proOf(oldNo);
  const p: Pro = o ? { ...o } : { no, src: "", ro: "", ref: "", dept: "", bu: "", site: "", dso: "", prog: "", urgent: "", pemohon: "", pengguna: "", butuh: "", akhir: "", ket: "", note: "", items: [], steps: [], manual: true, upd: t, log: [{ t, by: by(), text: `Dibuat manual · status ${v.prog}` }] };
  if (o && o.prog !== v.prog) p.log = [...o.log, { t, by: by(), text: `Status: ${o.prog || "-"} → ${v.prog} (manual)` }];
  Object.assign(p, { no, src: v.src, dept: v.dept.trim(), pemohon: v.pemohon.trim(), butuh: v.butuh, ket: v.ket.trim(), prog: v.prog, ro: v.ro.trim(), note: v.note.trim(), upd: t });
  if (!o || o.manual) p.items = v.items; /* barang hasil impor tidak ditimpa dari formulir */
  PRO.list = o ? PRO.list.map((x) => (x.no === oldNo ? p : x)) : [...PRO.list, p]; savePro(); repaint(); return "";
}
export function setProg(no: string, prog: string) {
  const o = proOf(no); if (!o || o.prog === prog) return; const t = nowIso();
  PRO.list = PRO.list.map((x) => (x.no === no ? { ...x, prog, upd: t, log: [...x.log, { t, by: by(), text: `Status: ${o.prog || "-"} → ${prog} (manual)` }] } : x)); savePro(); repaint();
}
export async function deletePro(no: string) {
  if (!(await ask(`Hapus Pra RO ${no} dari aplikasi?\nData di sistem asal tidak berubah. Kalau diimpor lagi, Pra RO ini muncul kembali.`, { ok: "Hapus", danger: true }))) return false;
  GONE[no] = nowIso(); PRO.list = PRO.list.filter((p) => p.no !== no); savePro(); S.sheet = null; repaint(); notify("in", "Pra RO dihapus", { detail: no, key: "pro" }); return true;
}
export async function dlPro() {
  const L = PRO.list.slice().sort(sortPro); if (!L.length) return;
  const rows = L.flatMap((p) => (p.items.length ? p.items : [{ kode: "", nama: "", qty: 0, um: "" }]).map((i) => [p.no, p.src, p.ro, p.dept, p.pemohon, p.butuh, p.prog, i.kode, i.nama, i.qty, i.um, p.manual ? "manual" : "impor"]));
  try { await saveFile(`monitoring_pra_ro_${today()}.xlsx`, await sheetFile(["No. Pra RO", "Source", "No. RO", "Departemen", "Pemohon", "Tgl. Butuh", "Status", "Kode Item", "Nama Item", "Qty", "UM", "Asal"], rows, "Pra RO")); }
  catch { notify("er", "Gagal membuat file", { detail: XLSX_MSG, key: "pro" }); }
}
export const countBy = (k: (p: Pro) => string) => { const m: Record<string, number> = {}; PRO.list.forEach((p) => { const x = k(p); m[x] = (m[x] || 0) + 1; }); return m; };
export const openCount = () => PRO.list.filter((p) => !isDone(p.prog)).length;

function demoPro(): Pro[] {
  const mk = (no: string, src: string, prog: string, butuh: string, pem: string, ket: string, it: [string, string, number, string][]): Pro => ({
    no, src, ro: "", ref: "", dept: src === "EAM" ? "LGL" : "WHLA", bu: "", site: "Lemah Abang", dso: "", prog, urgent: "Non Urgent", pemohon: pem, pengguna: "", butuh, akhir: "", ket, note: "",
    items: it.map(([kode, nama, qty, um]) => ({ kode, nama, qty, um, spek: "", prog })), steps: [{ k: "Request", who: pem, t: "2026-12-01" }, { k: "Approval SH", who: "Supervisor Demo", t: "2026-12-02 09:10" }], manual: false, upd: nowIso(),
    log: [{ t: nowIso(), by: "Admin Demo", text: `Diimpor · status ${prog}` }] });
  return [
    mk("37401", "EAM", "Approval User", "2026-12-20", "Rina", "Kebutuhan housekeeping akhir tahun (data contoh)", [["10016", "Cat Tembok 5 kg", 6, "PC"], ["10017", "Kuas 3 inch", 10, "PC"]]),
    mk("37402", "EAM", "Proses Pricing", "2026-12-05", "Rina", "Buffer stok perbaikan (data contoh)", [["10012", "Mata Bor 6 mm", 20, "PC"]]),
    mk("2612000115", "QAD", "Proses Buyer", "2026-12-12", "Dewa", "Pengadaan APD (data contoh)", [["10023", "Sarung Tangan Kerja", 40, "PSG"], ["10024", "Helm Proyek", 12, "PC"]]),
    mk("2612000120", "QAD", "Proses Selesai", "2026-12-03", "Dewa", "Kabel dan stop kontak (data contoh)", [["10025", "Kabel NYM 2x1,5", 3, "RL"]]),
  ];
}

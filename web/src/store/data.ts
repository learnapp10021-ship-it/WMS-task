/* Import Informasi Rak, cadangan, pemulihan, hapus data. S.msg memakai **tebal** dan baris baru. */
import type { AdjKey, Entry, Rack } from "../lib/types.ts";
import { nat, rid, today } from "../lib/util.ts";
import { ADJL, fixEntry, legacyEntry, normalize, validEntry } from "../domain/config.ts";
import { areaObj, conf, curDone, entries, me, role, saves, visibleAreas } from "../domain/derive.ts";
import { decodeText, locate, pickSheet, qtyNum, txt } from "../domain/parse.ts";
import { D, R, S, emit, save } from "./state.ts";
import { ask, info, notify } from "./ui.ts";
import { NET } from "../lib/net.ts";
import { XLSX_MSG, histList, loadXlsx, saveFile } from "./files.ts";
import { commit } from "./commit.ts";
import { flush, flushWait, uploadArea, uploadPending } from "./sync.ts";

function areaOf(c: string) { const l = conf().areas.map((a) => a.code).sort((a, b) => b.length - a.length).find((a) => c.startsWith(a + "-")); return l || "?"; }
export function fileIn(f?: File) {
  if (!f) return; S.msg = "Memproses file…"; S.msgKind = "in"; emit(); notify("load", "Memproses file…", { detail: f.name, key: "import" }); const rd = new FileReader();
  const gagal = (m: string) => { S.msg = m; S.msgKind = "er"; emit(); notify("er", "Import gagal", { detail: m, key: "import" }); };
  rd.onerror = () => gagal("File tidak bisa dibaca.");
  if (/\.xlsx?$/i.test(f.name)) {
    loadXlsx().then((X) => {
      rd.onload = (e) => { try { const w = X.read(e.target!.result, { type: "array" }); void procSafe(pickSheet(w.SheetNames, (n) => X.utils.sheet_to_json(w.Sheets[n], { header: 1, defval: "" }))); } catch { gagal("File tidak bisa dibaca."); } };
      rd.readAsArrayBuffer(f);
    }, () => gagal(XLSX_MSG + " Atau tempel data / pakai file CSV."));
  } else { rd.onload = (e) => { try { void procSafe(txt(decodeText(e.target!.result as ArrayBuffer))); } catch { gagal("File tidak bisa dibaca."); } }; rd.readAsArrayBuffer(f); }
}
export function paste() { if (S.paste.trim()) void procSafe(txt(S.paste)); else { notify("wa", "Belum ada data", { detail: "Tempel data dari Excel dulu, atau pilih file.", key: "import" }); document.getElementById("pt")?.focus(); } }

interface Parsed { X: Record<string, Rack>; ar: string[]; n: number; unknown: number; skip: number; off: number; names: Record<string, string> }
/* Membaca tabel Informasi Rak TANPA mengubah data apa pun (aman dipanggil berulang, mis. untuk pengecekan sebelum menimpa). */
export function parseRack(rows: unknown[][]): Parsed | { err: string } {
  const L = locate(rows);
  if (!L) return { err: "Kolom **Rak** tidak ditemukan. Pastikan file Informasi Rak lengkap dengan baris judul." };
  const { hi, ix } = L;
  if (ix.kd < 0 || ix.oh < 0) return { err: "Kolom **Kode Item** atau **Onhand** tidak ditemukan." };
  const g = (r: any, k: keyof typeof ix): any => (ix[k] >= 0 ? r[ix[k]] ?? "" : ""), allowed = new Set(visibleAreas()), known = new Set(conf().areas.map((a) => a.code)), off0 = new Set(conf().areas.filter((a) => !a.active).map((a) => a.code));
  const X: Record<string, Rack> = {}, names: Record<string, string> = {}; let unknown = 0, skip = 0, off = 0, n = 0;
  rows.slice(hi + 1).forEach((r) => {
    const c = String(g(r, "rak")).trim().toUpperCase(); if (!c) return;
    let a = String(g(r, "ar")).trim().toUpperCase(); if (!known.has(a)) a = areaOf(c); if (!known.has(a)) { unknown++; return; } if (!allowed.has(a)) { if (off0.has(a)) off++; else skip++; return; }
    const kd = String(g(r, "kd")).trim(), nmx = String(g(r, "nm")).trim(); if (kd && nmx) names[kd] = nmx;
    const o = (X[c] = X[c] || { area: a, status: String(g(r, "st")), items: [] });
    if (kd) { o.items.push({ s: kd, n: nmx || kd, q: qtyNum(g(r, "oh")), ag: g(r, "ag") === "" ? null : Number(g(r, "ag")), sg: String(g(r, "sg")), bs: Number(g(r, "bs")) || 0, bm: Number(g(r, "bm")) || 0 }); n++; }
  });
  return { X, ar: [...new Set(Object.values(X).map((r) => r.area))].sort(nat), n, unknown, skip, off, names };
}
/* Import MENGGANTI semua rak (yang belum SO) di area yang ada di file. File yang terpotong/keliru bisa menghapus banyak rak sekaligus,
   jadi area yang akan menyusut ≥ 30% dan ≥ 5 rak dicatat di sini untuk dikonfirmasi dulu. */
export function dropPlan(P: Parsed): { a: string; now: number; baru: number }[] {
  const sudah = curDone();
  return P.ar.map((a) => ({ a, now: Object.keys(D.racks).filter((c) => D.racks[c].area === a && !sudah[c]).length, baru: Object.keys(P.X).filter((c) => P.X[c].area === a && !sudah[c]).length }))
    .filter((d) => d.now - d.baru >= 5 && d.baru < d.now * 0.7);
}
export async function procSafe(rows: unknown[][]) {
  const P = parseRack(rows);
  if (!("err" in P)) {
    const d = dropPlan(P);
    if (d.length && !(await ask(`Import ini akan MENGURANGI jumlah rak:\n${d.map((x) => `Area ${x.a}: ${x.now} → ${x.baru} rak`).join("\n")}\nRak yang tidak ada di file akan dihapus. Pastikan file berisi SELURUH rak area tersebut.`, { ok: "Lanjutkan import" }))) {
      S.msg = "Import dibatalkan. Data rak tidak diubah."; S.msgKind = "wa"; emit(); notify("wa", "Import dibatalkan", { detail: "Data rak tidak diubah.", key: "import" }); return;
    }
  }
  proc(rows);
}
export function proc(rows: unknown[][]) {
  /* tanpa ringkasan = gagal; isi pesan lengkap tetap tampil di bawah tombol Proses data */
  const done = (m: string, ok?: { ringkas: string; lewat: boolean }) => {
    S.msg = m; S.msgKind = !ok ? "er" : ok.lewat ? "wa" : "ok"; S.paste = ""; emit();
    notify(S.msgKind, !ok ? "Import gagal" : ok.lewat ? "Import selesai, sebagian dilewati" : "Import berhasil", { detail: ok ? ok.ringkas : m.replace(/\*\*/g, ""), key: "import" });
  };
  const P = parseRack(rows); if ("err" in P) return done(P.err);
  const { X, ar, n, unknown, skip, off } = P;
  if (!ar.length) return done(`Tidak ada rak yang bisa diproses.${unknown ? ` ${unknown} baris areanya belum terdaftar.` : ""}${skip ? ` ${skip} baris di luar area tugasmu.` : ""}${off ? ` ${off} baris areanya nonaktif.` : ""}`);
  Object.assign(D.names, P.names);
  /* Hanya rak yang belum SO pada siklus ini yang diperbarui. Rak yang sudah SO dibiarkan (diisi hanya bila belum ada di HP). */
  const sudah = curDone(), lewati = new Set(Object.keys(X).filter((c) => sudah[c]));
  Object.keys(D.racks).forEach((c) => { if (ar.includes(D.racks[c].area) && !sudah[c]) delete D.racks[c]; });
  Object.entries(X).forEach(([c, r]) => { if (!sudah[c] || !D.racks[c]) D.racks[c] = r; });
  const baru = Object.keys(X).length - lewati.size, baris = n - [...lewati].reduce((t, c) => t + X[c].items.length, 0);
  /* Versi data HARUS lebih besar dari versi yang sudah diketahui (lokal/diterima) dan dari versi saat SO disimpan, walau jam HP ini meleset:
     jam yang tertinggal membuat hasil import diabaikan semua perangkat lain. */
  const now = Date.now(), batas = saves(); ar.forEach((a) => (D.rackUpd[a] = Math.max(now, (D.rackUpd[a] || 0) + 1, ...batas.map((m) => (m.upd?.[a] ?? -1) + 1)))); save(true); ar.forEach((a) => uploadArea(a, true));
  const sm = ar.map((a) => { const m = areaObj(a)!.master, c = Object.values(X).filter((r) => r.area === a).length; return !m || c === m ? `${a}: ${c} rak` : `${a}: ${c} rak dari ${m} (master)`; }).join("\n");
  const sdh = lewati.size ? `\n${lewati.size} rak sudah SO dilewati, datanya tidak diubah.` : "";
  done(`${baru} rak (${baris} baris) berhasil diimport.${sdh}\n${sm}${unknown ? `\n${unknown} baris dilewati karena areanya belum terdaftar.` : ""}${skip ? `\n${skip} baris dilewati karena di luar area tugasmu.` : ""}${off ? `\n${off} baris dilewati karena areanya nonaktif.` : ""}`,
    { ringkas: `${baru} rak (${baris} baris)${lewati.size ? ` · ${lewati.size} sudah SO dilewati` : ""}${unknown + skip + off ? ` · ${unknown + skip + off} baris dilewati` : ""}`, lewat: unknown + skip + off > 0 });
}
export function backup() { return saveFile(`cadangan_so_rak_${today()}.json`, JSON.stringify({ v: 3, racks: D.racks, rackUpd: D.rackUpd, names: D.names, log: entries(), conf: conf(), hist: histList() })); }
export function restore(f?: File) {
  if (!f) return; const rd = new FileReader(); rd.onload = async (e) => {
    let x: any; try { x = JSON.parse(e.target!.result as string); if (!x || !x.racks || typeof x.racks !== "object" || Array.isArray(x.racks) || (!x.done && !Array.isArray(x.log))) throw 0; } catch { return info("File cadangan tidak valid."); }
    if (!(await ask("Pulihkan cadangan? Data rak di HP ini diganti, riwayat SO digabungkan."))) return;
    let list: any[] = x.log || Object.entries<any>(x.done).map(([c, d]) => legacyEntry(c, d));
    if (role() === "pic") list = list.filter((q) => q && q.pic === me()!.id);
    const have = new Set(entries().map((q) => q.id));
    const sebelum = D.log.length;
    list.filter(validEntry).map(fixEntry).filter((q: Entry) => !have.has(q.id)).forEach((q: Entry) => D.log.push(Object.assign({}, q, { s: 0 })));
    const tambah = D.log.slice(sebelum).filter((q) => q.a === "ok" || q.a === "batal").length;
    const okR = Object.entries<any>(x.racks).filter(([c, r]) => c !== "__proto__" && r && Array.isArray(r.items)), vis = new Set(visibleAreas()), allow = new Set<string>(okR.map(([, r]) => r.area).filter((a) => vis.has(a)));
    Object.keys(D.racks).forEach((c) => { if (allow.has(D.racks[c].area)) delete D.racks[c]; });
    okR.forEach(([c, r]) => { if (allow.has(r.area)) { D.racks[c] = r; D.rackUpd[r.area] = Math.max(Date.now(), (D.rackUpd[r.area] || 0) + 1); } });
    Object.assign(D.names, x.names || {}); emit(); save(true); [...allow].forEach((a) => uploadArea(a, true)); flush();
    if (x.conf && role() === "admin" && (await ask("Pulihkan juga pengaturan PIC, area, dan deadline dari cadangan?"))) await commit("Cadangan", (c) => { const r = c.rev; Object.assign(c, normalize(x.conf), { rev: r }); return "Pengaturan dipulihkan dari file cadangan"; });
    if (!x.conf && x.cfg && role() === "admin") await commit("Cadangan", (c) => (Object.keys(ADJL) as AdjKey[]).filter((k) => x.cfg[k] !== undefined && String(x.cfg[k]) !== String(c.adj[k])).map((k) => { const t = `${ADJL[k]}: ${c.adj[k]} → ${x.cfg[k]}`; c.adj[k] = String(x.cfg[k]); return t; }).join("; "));
    S.msg = "Cadangan dipulihkan."; S.msgKind = "ok"; emit();
    notify("ok", "Cadangan dipulihkan", { detail: `${okR.filter(([, r]) => allow.has(r.area)).length} rak · ${tambah} hasil SO ditambahkan`, key: "restore" });
  };
  rd.readAsText(f);
}
export async function wipe() {
  const pend = D.log.filter((e) => !e.s).length;
  if (!(await ask(`Hapus data rak dan hasil SO di HP ini?${R.db ? `\nData yang sudah terkirim tetap ada dan akan dimuat ulang.${pend ? `\n${pend} hasil BELUM terkirim akan hilang.` : ""}` : "\nData tidak bisa dikembalikan tanpa file cadangan."}`, { ok: "Hapus", danger: true }))) return;
  D.racks = {}; D.rackUpd = {}; D.log = []; D.dev = rid(); S.msg = ""; emit(); save(true);
  if (R.db) location.reload(); else notify("ok", "Data di HP ini dihapus", { key: "wipe" });
}
export function resync() {
  if (!R.db) { info("Belum tersambung. Buka aplikasi dari link yang dibagikan."); return; }
  D.log.forEach((e) => (e.s = 0));
  const areas = [...new Set(Object.values(D.racks).map((r) => r.area))].filter((a) => visibleAreas().includes(a));
  if (!NET.online) { flush(); areas.forEach((a) => uploadArea(a)); notify("wa", "Sedang offline", { detail: "Data dikirim otomatis saat online.", key: "sync" }); return; }
  notify("load", "Mengirim data…", { key: "sync" });
  /* laporan berjalan di latar agar tombol lain tidak ikut terkunci bila jaringan lambat */
  void laporKirim(areas, Promise.all([flushWait(), ...areas.map((a) => uploadArea(a))]));
}
async function laporKirim(areas: string[], kirim: Promise<unknown>) {
  let t: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([kirim.catch(() => {}), new Promise((r) => (t = setTimeout(r, 25000)))]); clearTimeout(t);
  const sisa = D.log.filter((e) => !e.s).length, rak = areas.filter(uploadPending);
  if (R.blocked) notify("er", "Pengiriman ditolak", { detail: "Akun ini harus pemilik atau Editor aplikasi.", key: "sync" });
  else if (sisa || rak.length) notify("wa", "Sebagian data belum terkirim", { detail: [sisa ? `${sisa} hasil SO` : "", rak.length ? `data rak area ${rak.join(", ")}` : ""].filter(Boolean).join(" dan ") + ". Dicoba lagi otomatis.", key: "sync" });
  else notify("ok", "Semua data terkirim", { key: "sync" });
}

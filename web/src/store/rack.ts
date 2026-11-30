/* Login dan alur hitung rak */
import type { Entry, Item } from "../lib/types.ts";
import { clone, hashPin, rid, nat } from "../lib/util.ts";
import { allRacks, canWork, curDone, cycle, dq, hasDif, me, mine, person } from "../domain/derive.ts";
import { ROLE } from "../domain/config.ts";
import { NET } from "../lib/net.ts";
import { D, R, S, emit, repaint, save, type Sheet } from "./state.ts";
import { ask, clearNotes, dismissKey, info, notify } from "./ui.ts";
import { flush, notifyCheck, writeAccount } from "./sync.ts";
import { M } from "./master.ts";

function enter(id: string) {
  D.who = id; S.tab = ""; S.area = ""; S.seen = null; save(); emit();
  const p = me(); clearNotes(); if (p) notify("ok", `Masuk sebagai ${p.name}`, { detail: ROLE[p.role], key: "auth" });
  notifyCheck(); writeAccount();
}
export async function doLogin(id: string) {
  const p = person(id); if (!p) return;
  if (p.pin && !R.owner) { const v = await ask(`Masukkan PIN ${p.name}`, { input: "password", ok: "Masuk" }); if (v === null) return; if ((await hashPin(v)) !== p.pin) { notify("er", "PIN salah", { detail: "Coba masukkan PIN lagi.", key: "auth" }); return; } }
  enter(id);
}
/* Login lewat formulir (pilih pengguna + PIN). Mengembalikan pesan kesalahan, atau "" bila berhasil. Aturan PIN sama dengan doLogin. */
export async function loginWith(id: string, pin: string): Promise<string> {
  const p = person(id); if (!p) return "Pilih pengguna dulu.";
  if (p.pin && !R.owner) { if (!pin.trim()) return "Masukkan PIN."; if ((await hashPin(pin.trim())) !== p.pin) return "PIN salah. Coba lagi."; }
  enter(id); return "";
}
export function logout() { D.who = ""; S.tab = ""; S.seen = null; save(); emit(); clearNotes(); notify("in", "Kamu sudah keluar", { key: "auth" }); }
/* pesan tentang isian panel (barang, formulir) tidak relevan lagi setelah panelnya diganti atau ditutup */
const bersihkan = () => dismissKey("item", "form");
export function closeSheet() { S.sheet = null; S.auto = false; bersihkan(); repaint(); }

type RackSheet = Extract<Sheet, { kind: "rack" }>;
let seq = 0;
export function openRack(c: string) {
  if (!canWork(c)) { notify("er", "Rak ini bukan area tugasmu", { key: "rack" }); return; }
  const r = allRacks()[c], d = curDone()[c]?.e, items: Item[] = clone(r.items), val: Record<number, number> = {};
  if (d) {
    d.rows.filter((x) => x.x).forEach((x) => { if (!items.some((i) => i.s === x.sku)) items.push({ s: x.sku, n: x.name, q: 0, x: 1 }); });
    const used = new Set<number>(); items.forEach((i, n) => { const k = d.rows.findIndex((x, j) => x.sku === i.s && !used.has(j)); if (k >= 0) { used.add(k); val[n] = d.rows[k].act; } });
  }
  bersihkan(); S.sheet = { kind: "rack", n: ++seq, c, items, val, type: d ? d.type! : "stock", was: !!d }; repaint();
}
const sheet = () => (S.sheet?.kind === "rack" ? (S.sheet as RackSheet) : null);
export function setVal(n: number, v: string | number) { const sh = sheet(); if (!sh) return; sh.val[n] = v; repaint(); }
export function step(n: number, d: number) { const sh = sheet()!, v = String(sh.val[n] ?? ""), b = v === "" ? +sh.items[n].q || 0 : +v; setVal(n, Math.max(0, b + d)); }
export const same = (n: number) => setVal(n, +sheet()!.items[n].q || 0);
export function setType(t: "stock" | "item") { sheet()!.type = t; repaint(); }
export function addLog(e: Partial<Entry> & Pick<Entry, "a" | "rack" | "area" | "rows">) {
  const p = me()!; const full = Object.assign({ id: D.dev + "-" + rid(), t: new Date().toISOString(), pic: p.id, name: p.name, s: 0 }, e) as Entry;
  D.log.push(full); emit(); save(true); flush(); return full;
}
export async function finishRack(auto: boolean) {
  const sh = sheet(); if (!sh) return; const c = sh.c;
  if (!canWork(c)) { await info("Pembagian area sudah berubah. Rak ini bukan tugasmu lagi, jadi hasilnya tidak disimpan."); closeSheet(); return; }
  if (auto) { sh.items.forEach((i, n) => (sh.val[n] = +i.q || 0)); emit(); }
  const rows = sh.items.map((i, n) => { const v = String(sh.val[n] ?? ""); return { sku: i.s, name: i.n, sys: +i.q || 0, act: v === "" ? null : +v, x: i.x ? 1 : 0 }; });
  const bad = rows.findIndex((x) => x.act !== null && (!Number.isInteger(x.act) || x.act < 0)); if (bad >= 0) { notify("er", "Jumlah belum benar", { detail: "Jumlah harus angka bulat, 0 atau lebih.", key: "rack" }); document.getElementById("a" + bad)?.focus(); return; }
  if (rows.some((x) => x.act === null) && !(await ask("Ada barang yang kotaknya belum diisi. Dianggap jumlahnya 0?"))) return;
  if (S.sheet !== sh) return;
  const done = rows.map((x) => ({ ...x, act: x.act ?? 0 }));
  if (done.some((x) => x.x) && sh.type === "stock") { sh.type = "item"; emit(); await info("Ada barang yang berbeda dengan sistem, jadi otomatis memakai Hitung ulang dari nol (Item)."); }
  const e = addLog({ a: "ok", rack: c, area: allRacks()[c].area, type: sh.type, rows: done, cycle: cycle().start });
  const hasil = hasDif(e) ? `Selisih ${dq(e)} pcs · koreksi ${e.type === "item" ? "Item" : "Stock"}` : "Semua sesuai sistem";
  notify("ok", `Rak ${c} tersimpan`, { detail: R.db && !NET.online ? `${hasil} · dikirim saat online` : hasil, key: "rack" }); if (S.auto) nextRack(); else closeSheet();
}
export function nextRack() {
  const done = curDone(), p = mine().filter(([c]) => !done[c]);
  if (!p.length) { closeSheet(); notify("ok", "Semua rak selesai", { detail: "Unduh file adjustment di tab Hasil.", key: "rack-all" }); return; }
  openRack(p[0][0]);
}
export function startSO() { S.auto = true; nextRack(); }
/* Item yang dikenal aplikasi: master Supabase (diutamakan) + nama dari import (D.names) + semua item di data rak lokal. Kode (article) inilah yang masuk ke file adjustment. */
export function knownItems(skip: Set<string>): [string, string][] {
  const m = new Map<string, string>();
  M.items.forEach(([c, n]) => m.set(c, n));
  Object.entries(D.names).forEach(([c, n]) => { if (c && n && !m.has(c)) m.set(c, n); });
  Object.values(D.racks).forEach((r) => (r.items || []).forEach((i) => { if (i.s && !m.has(i.s)) m.set(i.s, i.n || i.s); }));
  return [...m.entries()].filter(([c]) => !skip.has(c)).sort((a, b) => nat(a[1], b[1])); /* urutan sama dengan localeCompare numerik, jauh lebih cepat untuk ribuan item */
}
export async function addItem() {
  const sh = sheet(); if (!sh) return;
  const list = knownItems(new Set(sh.items.map((i) => i.s)));
  let s = "", typed = false;
  if (list.length) {
    const r = await ask("Pilih barang yang ada di rak ini, tapi tidak sesuai sistem.", { pick: list, ok: "Ketik kode manual" });
    if (r === null || S.sheet !== sh) return;
    if (typeof r === "string") s = r; else typed = true;
  } else typed = true;
  if (typed) {
    s = ((await ask("Ketik Kode Item barang yang ada di rak", { input: "text", ok: "Tambah" })) || "").trim(); if (!s || S.sheet !== sh) return;
    if (!/^\d+$/.test(s) && !(await ask("Kode item bukan angka semua. Tetap dipakai?"))) return;
  }
  if (sh.items.some((i) => i.s === s)) { notify("wa", "Item sudah ada di daftar", { detail: `Kode item ${s}`, key: "item" }); return; }
  sh.items.push({ s, n: list.find(([c]) => c === s)?.[1] || D.names[s] || "(item di luar sistem)", q: 0, x: 1 }); emit();
  notify("ok", "Barang ditambahkan", { detail: `${sh.items[sh.items.length - 1].n} · isi jumlah yang ada di rak.`, key: "item" });
}
export async function undoRack() {
  const sh = sheet()!; if (!(await ask("Batalkan hasil SO rak ini?\nPembatalan tetap tercatat di riwayat.", { ok: "Batalkan SO", danger: true }))) return;
  if (!canWork(sh.c)) return closeSheet(); addLog({ a: "batal", rack: sh.c, area: allRacks()[sh.c].area, rows: [], from: cycle().start }); closeSheet();
  notify("in", `SO rak ${sh.c} dibatalkan`, { detail: "Pembatalan tercatat di riwayat.", key: "rack" });
}

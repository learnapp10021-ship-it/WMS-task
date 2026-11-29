/* Login dan alur hitung rak */
import type { Entry, Item } from "../lib/types.ts";
import { clone, hashPin, r6, rid } from "../lib/util.ts";
import { allRacks, canWork, curDone, cycle, me, mine, person, roundMode } from "../domain/derive.ts";
import { D, R, S, emit, save, type Sheet } from "./state.ts";
import { ask, info, toast } from "./ui.ts";
import { flush, notifyCheck, writeAccount } from "./sync.ts";
import { M } from "./master.ts";

function enter(id: string) { D.who = id; S.tab = ""; S.area = ""; S.seen = null; save(); emit(); notifyCheck(); writeAccount(); }
export async function doLogin(id: string) {
  const p = person(id); if (!p) return;
  if (p.pin && !R.owner) { const v = await ask(`Masukkan PIN ${p.name}`, { input: "password", ok: "Masuk" }); if (v === null) return; if ((await hashPin(v)) !== p.pin) { toast("PIN salah"); return; } }
  enter(id);
}
/* Login lewat formulir (pilih pengguna + PIN). Mengembalikan pesan kesalahan, atau "" bila berhasil. Aturan PIN sama dengan doLogin. */
export async function loginWith(id: string, pin: string): Promise<string> {
  const p = person(id); if (!p) return "Pilih pengguna dulu.";
  if (p.pin && !R.owner) { if (!pin.trim()) return "Masukkan PIN."; if ((await hashPin(pin.trim())) !== p.pin) return "PIN salah. Coba lagi."; }
  enter(id); return "";
}
export function logout() { D.who = ""; S.tab = ""; S.seen = null; save(); emit(); }
export function closeSheet() { S.sheet = null; S.auto = false; emit(); }

type RackSheet = Extract<Sheet, { kind: "rack" }>;
let seq = 0;
export function openRack(c: string) {
  if (!canWork(c)) { toast("Rak ini bukan area tugasmu"); return; }
  const r = allRacks()[c], d = curDone()[c]?.e, items: Item[] = clone(r.items), val: Record<number, number> = {};
  if (d) {
    d.rows.filter((x) => x.x).forEach((x) => { if (!items.some((i) => i.s === x.sku)) items.push({ s: x.sku, n: x.name, q: 0, x: 1 }); });
    const used = new Set<number>(); items.forEach((i, n) => { const k = d.rows.findIndex((x, j) => x.sku === i.s && !used.has(j)); if (k >= 0) { used.add(k); val[n] = d.rows[k].act; } });
  }
  S.sheet = { kind: "rack", n: ++seq, c, items, val, type: d ? d.type! : "stock", was: !!d }; emit();
}
const sheet = () => (S.sheet?.kind === "rack" ? (S.sheet as RackSheet) : null);
export function setVal(n: number, v: string | number) { const sh = sheet(); if (!sh) return; sh.val[n] = v; emit(); }
export function step(n: number, d: number) { const sh = sheet()!, v = String(sh.val[n] ?? ""), b = v === "" ? +sh.items[n].q || 0 : +v; setVal(n, Math.max(0, r6(b + d))); }
export const same = (n: number) => setVal(n, +sheet()!.items[n].q || 0);
export function setType(t: "stock" | "item") { sheet()!.type = t; emit(); }
export function addLog(e: Partial<Entry> & Pick<Entry, "a" | "rack" | "area" | "rows">) {
  const p = me()!; const full = Object.assign({ id: D.dev + "-" + rid(), t: new Date().toISOString(), pic: p.id, name: p.name, s: 0 }, e) as Entry;
  D.log.push(full); emit(); save(true); flush(); return full;
}
export async function finishRack(auto: boolean) {
  const sh = sheet(); if (!sh) return; const c = sh.c;
  if (!canWork(c)) { await info("Pembagian area sudah berubah. Rak ini bukan tugasmu lagi, jadi hasilnya tidak disimpan."); closeSheet(); return; }
  if (auto) { sh.items.forEach((i, n) => (sh.val[n] = +i.q || 0)); emit(); }
  const rows = sh.items.map((i, n) => { const v = String(sh.val[n] ?? ""); return { sku: i.s, name: i.n, sys: +i.q || 0, act: v === "" ? null : +v, x: i.x ? 1 : 0 }; });
  /* angka bulat, kecuali barang yang stok sistemnya memang desimal (mis. 12,5 meter hasil import) */
  const bad = rows.findIndex((x) => x.act !== null && !(Number.isFinite(x.act) && x.act >= 0 && (Number.isInteger(x.act) || !Number.isInteger(x.sys)))); if (bad >= 0) { toast("Jumlah harus angka bulat, 0 atau lebih"); document.getElementById("a" + bad)?.focus(); return; }
  if (rows.some((x) => x.act === null) && !(await ask("Ada barang yang kotaknya belum diisi. Dianggap jumlahnya 0?"))) return;
  if (S.sheet !== sh) return;
  const done = rows.map((x) => ({ ...x, act: x.act ?? 0 }));
  if (done.some((x) => x.x) && sh.type === "stock") { sh.type = "item"; emit(); await info("Ada barang yang berbeda dengan sistem, jadi otomatis memakai Hitung ulang dari nol (Item)."); }
  addLog({ a: "ok", rack: c, area: allRacks()[c].area, type: sh.type, rows: done, cycle: cycle().start });
  toast(`Rak ${c} tersimpan`); if (S.auto) nextRack(); else closeSheet();
}
export function nextRack() {
  const done = curDone(), p = mine().filter(([c]) => !done[c]);
  if (!p.length) { closeSheet(); toast("Semua rak selesai"); return; }
  openRack(p[0][0]);
}
export function startSO() { S.auto = true; nextRack(); }
/* Item yang dikenal aplikasi: master Supabase (diutamakan) + nama dari import (D.names) + semua item di data rak lokal. Kode (article) inilah yang masuk ke file adjustment. */
export function knownItems(skip: Set<string>): [string, string][] {
  const m = new Map<string, string>();
  M.items.forEach(([c, n]) => m.set(c, n));
  Object.entries(D.names).forEach(([c, n]) => { if (c && n && !m.has(c)) m.set(c, n); });
  Object.values(D.racks).forEach((r) => (r.items || []).forEach((i) => { if (i.s && !m.has(i.s)) m.set(i.s, i.n || i.s); }));
  return [...m.entries()].filter(([c]) => !skip.has(c)).sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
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
  if (sh.items.some((i) => i.s === s)) { toast("Item sudah ada di daftar"); return; }
  sh.items.push({ s, n: list.find(([c]) => c === s)?.[1] || D.names[s] || "(item di luar sistem)", q: 0, x: 1 }); emit();
}
export async function undoRack() {
  const sh = sheet()!; if (!(await ask("Batalkan hasil SO rak ini?\nPembatalan tetap tercatat di riwayat.", { ok: "Batalkan SO", danger: true }))) return;
  if (!canWork(sh.c)) return closeSheet();
  /* mode putaran: hasil yang dibatalkan bisa berasal dari siklus sebelumnya, jadi batas pembatalan mundur sampai hasil itu */
  const e = curDone()[sh.c]?.e, from = roundMode() && e ? Math.min(cycle().start, Date.parse(e.t)) : cycle().start;
  addLog({ a: "batal", rack: sh.c, area: allRacks()[sh.c].area, rows: [], from }); closeSheet();
}

/* Master item (kode + nama) dari Supabase. Aplikasi hanya MEMBACA; upload dilakukan lewat dashboard Supabase.
   Konfigurasi dibaca saat jalan dari ./supabase-config.json (tanpa build ulang): { "url": "...", "anonKey": "...", "table": "items_master" }.
   Salinan terakhir disimpan di localStorage agar daftar tetap tersedia saat offline. */
import { emit } from "./state.ts";
import { notify } from "./ui.ts";
import { HttpError, fetchRetry } from "../lib/net.ts";

const MK = "so_master_v1", PAGE = 1000, MAX_PAGES = 200, FRESH = 30 * 60 * 1000, PARALLEL = 4;
const COLL = new Intl.Collator(undefined, { numeric: true }); /* satu collator dipakai ulang: jauh lebih cepat daripada localeCompare per pasangan */
export type MasterStatus = "off" | "loading" | "ok" | "error";
export const M = { items: [] as [string, string][], status: "off" as MasterStatus, t: 0, err: "" };

/* data dari luar tidak tepercaya: rapikan sebelum dipakai */
function clean(rows: unknown): [string, string][] {
  const m = new Map<string, string>();
  if (Array.isArray(rows)) rows.forEach((r: any) => {
    const c = String(r?.code ?? r?.[0] ?? "").trim().slice(0, 60), n = String(r?.name ?? r?.[1] ?? "").trim().slice(0, 200);
    if (c && !m.has(c)) m.set(c, n || c);
  });
  return [...m.entries()].sort((a, b) => COLL.compare(a[1], b[1]));
}
export function loadMasterCache() {
  try { const x = JSON.parse(localStorage.getItem(MK) as string); if (x && Array.isArray(x.items)) { M.items = clean(x.items); M.t = +x.t || 0; if (M.items.length) M.status = "ok"; /* salinan lokal dianggap valid; loadMaster(false) memeriksa umurnya */ } } catch { /* cache rusak: abaikan */ }
}
async function readConfig(): Promise<{ base: string; key: string; table: string } | null> {
  try {
    const r = await fetch("./supabase-config.json", { cache: "no-store" });
    if (!r.ok) return null;
    const c = await r.json(), base = String(c?.url ?? "").trim().replace(/\/+$/, ""), key = String(c?.anonKey ?? "").trim(), table = String(c?.table || "items_master").trim();
    if (!/^https?:\/\/[^\s/]+/.test(base) || !key || !/^[A-Za-z0-9_]{1,63}$/.test(table)) return null;
    return { base, key, table };
  } catch { return null; }
}
let busy = false;
export async function loadMaster(force = true) {
  if (busy) return;
  if (!force && M.status === "ok" && Date.now() - M.t < FRESH) return;
  busy = true; M.status = "loading"; M.err = ""; emit();
  try {
    const cfg = await readConfig();
    if (!cfg) { M.status = "off"; return; }
    /* kunci lama berbentuk JWT dikirim juga sebagai Bearer; kunci baru (sb_publishable_…) cukup lewat header apikey */
    const h: Record<string, string> = { apikey: cfg.key, Accept: "application/json" };
    if (cfg.key.startsWith("eyJ")) h.Authorization = "Bearer " + cfg.key;
    /* Halaman 1 membawa jumlah total (Content-Range). Sisanya diambil paralel (maks. PARALLEL); hasil dicek lengkap sebelum menggantikan
       salinan lama, supaya daftar tidak pernah terpotong. Tanpa total, jatuh ke pengambilan berurutan. Tiap permintaan: timeout + retry. */
    const url = (off: number) => `${cfg.base}/rest/v1/${cfg.table}?select=code,name&order=code.asc&limit=${PAGE}&offset=${off}`;
    const get = async (off: number, hh: Record<string, string>) => {
      try { const r = await fetchRetry(url(off), { headers: hh }); const rows = await r.json(); if (!Array.isArray(rows)) throw new Error("jawaban tidak dikenali"); return { rows, range: r.headers.get("content-range") || "" }; }
      catch (e) { if (e instanceof HttpError) throw new Error(e.status === 401 || e.status === 403 ? "akses ditolak (cek kunci dan kebijakan RLS)" : e.status === 404 ? "tabel tidak ditemukan" : "HTTP " + e.status); throw e; }
    };
    const first = await get(0, { ...h, Prefer: "count=exact" }), all: unknown[] = [...first.rows], total = +(/\/(\d+)$/.exec(first.range)?.[1] ?? NaN);
    if (first.rows.length >= PAGE) {
      if (Number.isFinite(total)) {
        const offs: number[] = []; for (let o = PAGE; o < total && offs.length < MAX_PAGES; o += PAGE) offs.push(o);
        const parts: unknown[][] = []; let next = 0;
        await Promise.all(Array.from({ length: Math.min(PARALLEL, offs.length) }, async () => { while (next < offs.length) { const i = next++; parts[i] = (await get(offs[i], h)).rows; } }));
        parts.forEach((p) => all.push(...p));
        if (all.length < total) throw new Error(`data belum lengkap (${all.length} dari ${total}), coba lagi`);
      } else {
        for (let p = 1; p < MAX_PAGES; p++) { const rows = (await get(p * PAGE, h)).rows; all.push(...rows); if (rows.length < PAGE) break; }
      }
    }
    M.items = clean(all); M.t = Date.now(); M.status = "ok";
    try { localStorage.setItem(MK, JSON.stringify({ t: M.t, items: M.items })); } catch { /* penyimpanan penuh: tetap dipakai di memori */ }
  } catch (e: any) {
    M.status = "error"; M.err = e && e.message ? String(e.message) : "gagal terhubung";
  } finally {
    busy = false; emit();
    /* hanya saat diminta lewat tombol; pemuatan otomatis tetap diam */
    if (force) {
      const st = M.status as MasterStatus;
      if (st === "ok") notify("ok", "Master item diperbarui", { detail: `${M.items.length} item`, key: "master" });
      else if (st === "error") notify("er", "Gagal memuat master", { detail: M.err, key: "master" });
      else notify("wa", "Belum tersambung ke Supabase", { key: "master" });
    }
  }
}

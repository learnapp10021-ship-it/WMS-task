/* Master item (kode + nama) dari Supabase. Aplikasi hanya MEMBACA; upload dilakukan lewat dashboard Supabase.
   Konfigurasi dibaca saat jalan dari ./supabase-config.json (tanpa build ulang): { "url": "...", "anonKey": "...", "table": "items_master" }.
   Salinan terakhir disimpan di localStorage agar daftar tetap tersedia saat offline. */
import { emit } from "./state.ts";

const MK = "so_master_v1", PAGE = 1000, MAX_PAGES = 200, FRESH = 30 * 60 * 1000;
export type MasterStatus = "off" | "loading" | "ok" | "error";
export const M = { items: [] as [string, string][], status: "off" as MasterStatus, t: 0, err: "" };

/* data dari luar tidak tepercaya: rapikan sebelum dipakai */
function clean(rows: unknown): [string, string][] {
  const m = new Map<string, string>();
  if (Array.isArray(rows)) rows.forEach((r: any) => {
    const c = String(r?.code ?? r?.[0] ?? "").trim().slice(0, 60), n = String(r?.name ?? r?.[1] ?? "").trim().slice(0, 200);
    if (c && !m.has(c)) m.set(c, n || c);
  });
  return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
}
export function loadMasterCache() {
  try { const x = JSON.parse(localStorage.getItem(MK) as string); if (x && Array.isArray(x.items)) { M.items = clean(x.items); M.t = +x.t || 0; } } catch { /* cache rusak: abaikan */ }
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
    const all: unknown[] = [];
    for (let p = 0; p < MAX_PAGES; p++) {
      const r = await fetch(`${cfg.base}/rest/v1/${cfg.table}?select=code,name&order=code.asc&limit=${PAGE}&offset=${p * PAGE}`, { headers: h });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "akses ditolak (cek kunci dan kebijakan RLS)" : r.status === 404 ? "tabel tidak ditemukan" : "HTTP " + r.status);
      const rows = await r.json();
      if (!Array.isArray(rows)) throw new Error("jawaban tidak dikenali");
      all.push(...rows);
      if (rows.length < PAGE) break;
    }
    M.items = clean(all); M.t = Date.now(); M.status = "ok";
    try { localStorage.setItem(MK, JSON.stringify({ t: M.t, items: M.items })); } catch { /* penyimpanan penuh: tetap dipakai di memori */ }
  } catch (e: any) {
    M.status = "error"; M.err = e && e.message ? String(e.message) : "gagal terhubung";
  } finally { busy = false; emit(); }
}

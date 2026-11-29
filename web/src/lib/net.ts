/* Jaringan: status online, backoff, fetch dengan timeout + retry. Tanpa dependensi. Lihat docs/PERFORMANCE.md. */
export const NET = { online: typeof navigator === "undefined" || navigator.onLine !== false };
const subs = new Set<(on: boolean) => void>();
/* dipanggil sekali saat start; mengembalikan fungsi pelepas. cb(true) = kembali online (waktunya sinkron ulang) */
export function watchNet(cb: (on: boolean) => void) {
  subs.add(cb);
  const up = () => { if (!NET.online) { NET.online = true; subs.forEach((f) => f(true)); } }, down = () => { if (NET.online) { NET.online = false; subs.forEach((f) => f(false)); } };
  if (subs.size === 1) { addEventListener("online", up); addEventListener("offline", down); }
  return () => { subs.delete(cb); };
}
/* 1 dtk, 2, 4, 8 … maksimal 60 dtk, plus acak ±20% agar ratusan perangkat tidak menyerbu server bersamaan */
export const backoff = (n: number, base = 1000, max = 60000) => Math.round(Math.min(max, base * 2 ** n) * (0.8 + Math.random() * 0.4));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export class HttpError extends Error { constructor(public status: number) { super("HTTP " + status); } }
const retryable = (s: number) => s === 408 || s === 425 || s === 429 || s >= 500;
/* Mengembalikan Response yang ok. Dicoba ulang untuk galat jaringan, timeout, 408/425/429/5xx (hormati Retry-After). 4xx lain langsung gagal. */
export async function fetchRetry(url: string, init: RequestInit = {}, o: { tries?: number; timeout?: number } = {}): Promise<Response> {
  const tries = o.tries ?? 3, timeout = o.timeout ?? 15000; let last: unknown;
  for (let i = 0; i < tries; i++) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
    try {
      const r = await fetch(url, { ...init, signal: ac.signal });
      if (r.ok) return r;
      last = new HttpError(r.status); if (!retryable(r.status)) throw last;
      const ra = +(r.headers.get("retry-after") || 0); if (i < tries - 1) await sleep(ra > 0 ? Math.min(ra * 1000, 30000) : backoff(i, 600));
    } catch (e) {
      if (e instanceof HttpError && !retryable(e.status)) throw e;
      last = e; if (i < tries - 1) await sleep(backoff(i, 600));
    } finally { clearTimeout(t); }
  }
  throw last;
}

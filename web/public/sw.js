/* Service Worker SO Rak WMS: HANYA menyimpan kode aplikasi (cangkang), tidak pernah data.
   - /assets/* (nama berhash, tidak pernah berubah isinya): cache-first.
   - halaman (index.html): network-first (maks. NAV_TIMEOUT) DAN selalu divalidasi ke server (cache: "no-cache"), karena GitHub Pages memberi max-age=600 sehingga HTTP cache bisa menyajikan versi lama hingga 10 menit. Cadangan dari cache hanya bila offline/lambat.
   - TIDAK disentuh: permintaan lintas-origin (Supabase, CDN), supabase-config.json, dan semua non-GET. Stok, master, dan transaksi tidak pernah dilayani dari sini.
   Naikkan VERSION bila logika SW berubah. Lihat docs/PERFORMANCE.md. */
const VERSION = "v3", CACHE = "so-rak-shell-" + VERSION, MAX_ASSETS = 80, NAV_TIMEOUT = 4000;
const scope = self.registration.scope, INDEX = scope + "index.html";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("so-rak-shell-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
async function trim(c) { const ks = await c.keys(), a = ks.filter((r) => r.url.includes("/assets/")); for (const r of a.slice(0, Math.max(0, a.length - MAX_ASSETS))) await c.delete(r); }
async function assetFirst(req) {
  const c = await caches.open(CACHE), hit = await c.match(req); if (hit) return hit;
  const res = await fetch(req); if (res.ok && res.type === "basic") { c.put(req, res.clone()).then(() => trim(c)).catch(() => {}); } return res;
}
async function pageFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req, { cache: "no-cache" }), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), NAV_TIMEOUT))]);
    if (res.ok && res.type === "basic") c.put(INDEX, res.clone()).catch(() => {});
    return res;
  } catch (err) { const hit = await c.match(INDEX); if (hit) return hit; throw err; }
}
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(scope) || u.pathname.endsWith("/supabase-config.json")) return;
  if (u.pathname.includes("/assets/") || u.pathname.includes("/vendor/")) { e.respondWith(assetFirst(r)); return; }
  if (r.mode === "navigate") e.respondWith(pageFirst(r));
});

# Performa, caching, dan ketahanan

Dokumen untuk engineer berikutnya. Semua perubahan di sini **tidak mengubah desain, alur kerja, format data, kunci `so_rak_v3`, atau struktur dokumen remote**.

## Arsitektur (penting untuk menilai apa yang relevan)
- Aplikasi = SPA statis. Data bersama (konfigurasi, riwayat SO, rak) ada di **database dokumen milik host Claude** (`window.claude.use("db")`, gaya Firestore: `doc/collection/onSnapshot`). Di luar host, aplikasi jalan **mode lokal** (data di `localStorage` perangkat).
- **Supabase hanya dipakai membaca master item** (`items_master`), read-only lewat kunci anon.
- Tidak ada server milik kita. Maka **Redis, cache query server, dan pagination sisi server untuk data transaksi tidak berlaku** (tidak ada lapisan untuk ditaruh). Itu diganti: cache turunan di klien, virtualisasi, dan pengambilan master yang efisien.
- Kompresi (gzip/brotli) dan CDN adalah fitur hosting (GitHub Pages/Vercel), bukan kode aplikasi. Header cache untuk Vercel ada di `web/vercel.json`.

## Ringkasan perubahan
| Area | Perubahan | File |
|---|---|---|
| Render awal | SheetJS (±900 KB) **tidak lagi di `<head>`**; dimuat saat butuh (dicoba 2x) dan dipanaskan saat halaman Data/Riwayat dibuka (berkas adjustment tidak memakainya) | `store/files.ts`, `index.html` |
| Code splitting | Monitor, Dashboard, Selisih/Hasil, Riwayat, Data, Pengaturan = potongan terpisah (`React.lazy`), diunduh saat idle setelah login. Home, Racks, Login tetap di bundel utama | `App.tsx` |
| CPU per render | `entries()` dan `doneIn()` di-cache (lihat aturan di bawah); urut natural pakai satu `Intl.Collator` | `domain/derive.ts`, `lib/util.ts` |
| Tulis penyimpanan | `save()` digabung (300 ms); transaksi/pengaturan/impor memakai `save(true)` langsung; sisa ditulis saat tab disembunyikan/ditutup | `store/state.ts` |
| Pencarian | Debounce 150 ms (rak); picker memakai `useDeferredValue` (tanpa jeda tetap); indeks teks huruf kecil di-cache per daftar item | `lib/hooks.ts`, `features/Racks.tsx`, `components/Shell.tsx` |
| Daftar besar | `VirtualList` (windowing, tinggi baris diukur) untuk daftar rak, Selisih, dan picker item. Daftar ≤ 60 baris dirender utuh. Batas lama "120 rak pertama" dihapus: semua rak terjangkau | `components/VirtualList.tsx` |
| Master item | Tidak diunduh ulang tiap buka aplikasi (TTL 30 menit, salinan lokal dipakai); halaman paralel (4) berdasar `Content-Range`; hasil diverifikasi lengkap sebelum mengganti salinan lama; timeout + retry | `store/master.ts`, `lib/net.ts` |
| Retry & offline | `fetchRetry` (timeout, backoff 1→60 dtk + jitter, hormati `Retry-After`); `flush()` dan `uploadArea()` retry otomatis; deteksi `online/offline`, status "Offline · n hasil menunggu dikirim" di header, sinkron otomatis saat kembali online | `lib/net.ts`, `store/sync.ts`, `main.tsx` |
| Stabilitas | `ErrorBoundary` per halaman (menu tetap hidup); gagal memuat potongan kode = muat ulang otomatis 1x | `components/ErrorBoundary.tsx` |
| Cache browser | Service Worker menyimpan **kode aplikasi saja** → buka cepat + bisa dibuka offline | `public/sw.js`, `main.tsx` |
| Mobile | Tab tersembunyi tidak render tiap 60 dtk; daftar virtual menjaga DOM kecil | `main.tsx` |

## Aturan cache (agar data stok/transaksi tidak kedaluwarsa)
Prinsip: **cache tidak pernah dipakai bila sumbernya berubah**.
- `entries()`: kunci = identitas `R.log`, `R.legacy`, `D.log` + panjang `D.log`. Riwayat hanya **ditambah** atau **diganti utuh**; kalau suatu hari ada kode yang mengubah entri **di tempat** (tanpa mengganti array/panjang), cache ini harus diganti dengan penghitung versi. `save()` hanya mengganti `D.log` bila ada yang dibuang.
- `doneIn(start,end)`: hasilnya **read-only** dan hanya berlaku untuk satu hasil `entries()`.
- `allRacks()`: dibuang di setiap `emit()` (isi `D.racks` diubah di tempat).
- Service Worker: hanya `/assets/*` (cache-first, nama berhash) dan `index.html` (network-first, batas 4 dtk, cadangan offline). **Tidak pernah** menyentuh lintas-origin (Supabase, CDN), `supabase-config.json`, atau non-GET.
- Master item: salinan lokal + TTL 30 menit (hanya nama/kode, bukan stok). "Muat ulang master" di tab Data memaksa ambil baru.
- Stok sistem per rak berasal dari impor WMS + dokumen remote, bukan dari cache apa pun di sini.

## Hasil ukur (Node, `npm run bench`, 5.000 rak × 6 item, 60.000 entri)
| Operasi | Sebelum | Sesudah |
|---|---|---|
| 1 render (curDone + doneIn + alerts + summary) | ±317 ms | ±31 ms |
| Render ulang tanpa data baru (klik UI, ketik, toast) | ±220 ms | ±16 ms |
| Urut natural 5.000 rak (`mine()`) | ±42 ms | ±6 ms |
| `entries()` setelah emit tanpa data baru | ±32 ms | ±0 ms |
| Transaksi baru → entries + curDone | – | ±27 ms |
| `save()` (14 MB) | ±100 ms **tiap panggilan** | ±60–100 ms, **digabung** |
Di browser (`npm run test:perf`): daftar 5.000 rak muncul ±100 ms dengan ±15 baris di DOM; picker 30 ribu item ±10 baris.
Ukuran bundel utama: 322 KB → 306 KB (gzip 100 KB); sebagian besar isinya React. Penghematan terbesar di muat awal adalah SheetJS keluar dari `<head>`.

## Menjalankan tes
```
cd web && npm run typecheck && npm test           # logika + KPI (Node)
npm run build && npm run build:offline            # lalu:
npm run test:ui                                   # menu, login, dashboard (Playwright)
npm run test:perf                                 # SW/offline, xlsx lazy, daftar virtual, picker, error boundary (pakai dist/)
npm run bench                                     # benchmark data besar
```
`tests/e2e.cjs` (perbandingan dengan HTML lama) sudah usang sebelum pekerjaan ini (alur "Barang lain" berubah) dan belum diperbarui.

## Deploy
`gh-pages`: salin **seluruh** isi `web/dist/` (termasuk `sw.js` dan `version.json`), pertahankan `supabase-config.json` dan `.nojekyll`. Vercel + Supabase: lihat `docs/DEPLOY_VERCEL_SUPABASE.md` (`vercel.json` di root repo mengatur header cache).
Naikkan `VERSION` di `public/sw.js` bila logika SW berubah (sekarang `v2`: navigasi selalu divalidasi ke server dengan `cache: "no-cache"`, karena GitHub Pages memberi `max-age=600`). Salin juga `version.json` (lihat docs/ADJUSTMENT_LOGIC.md, bagian Pengaman versi).

## Belum dikerjakan / batasan
- `save()` masih menulis seluruh `D` (satu kunci). Memecah rak ke kunci terpisah mempercepat tulis tetapi mengubah format penyimpanan.
- `so_log` listener memproses ulang hingga 1.000 dokumen tiap snapshot (batas API host; tidak ada `docChanges`).
- Delta sync master item (`updated_at`) belum dipakai; penghapusan di sumber tidak terdeteksi oleh delta.
- Virtualisasi memakai tinggi terukur: baris yang tingginya berubah setelah diukur dapat menggeser scroll sedikit.
- Tidak diverifikasi di perangkat/iOS Safari sungguhan; header kompresi/CDN GitHub Pages tidak bisa dicek dari sandbox.
- SheetJS dari CDN tanpa SRI (belum ada hash terverifikasi).

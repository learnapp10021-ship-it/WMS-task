# Status Pengembangan — SO Rak WMS

Diperbarui: 2026-11-28 · Branch kerja: `claude/so-rak-wms-hardening` (lokal, **belum di-push**: sesi ini hanya punya akses baca ke GitHub)

> **Catatan 2026-11-29:** dokumen ini ditulis untuk aplikasi satu file (HTML) lama. Folder `tests/`, `tests/run.js`, dan `patches/` yang disebut di bawah **tidak ada di repo**.
> Kode aktif ada di `web/`; tes: lihat `web/package.json`. Perubahan terbaru: lihat "Putaran SO" di akhir dokumen.

## 1. Ringkasan

- Repo `WMS-task` di GitHub hanya berisi `T.txt` kosong. Satu-satunya kode adalah `SO_Rak_WMS.html` (dilampirkan pemilik), diambil apa adanya sebagai baseline (commit `1b3eddc`).
- Aplikasi: stock opname (SO) per rak untuk gudang. PIC menghitung rak, aplikasi menghasilkan 3 file Excel adjustment untuk di-upload ke WMS.
- Pendekatan: audit baca-kode → tes karakterisasi (mengunci perilaku existing) → tes bug yang gagal di kode asli → perbaikan minimal → commit per task.
- Hasil: 37 tes unit + 1 smoke test di Chrome lulus. Bug B1–B7 terbukti di kode asli lalu diperbaiki; sisanya ada di backlog.
- Tidak ada fitur yang dihapus. Format file adjustment, struktur data lokal (`so_rak_v3`) dan dokumen remote tidak diubah.

## 2. Menjalankan tes

```
node tests/run.js              # semua tes (Node ≥ 18, tanpa npm install)
node tests/run.js t4           # hanya file yang namanya memuat "t4"
```

`tests/harness.js` menjalankan `<script>` inline aplikasi di `vm` Node dengan DOM tiruan. **Tidak** menguji tampilan visual dan **tidak** menguji API host (`window.claude`: `db`, `user`, `downloads`) — lihat bagian 9.

## 3. Arsitektur singkat

- `SO_Rak_WMS.html`: satu halaman, JS vanilla inline (±740 baris, tanpa build), CSS inline berbasis CSS variables (terang/gelap otomatis). Satu dependensi eksternal: SheetJS 0.18.5 dari cdnjs.
- Host: berjalan sebagai artifact Claude. Memakai `window.claude.use("db" | "user" | "downloads")`. Tanpa host → **mode lokal** (hanya `localStorage`, kunci `so_rak_v3`).
- State: `D` (persisten lokal), `R` (koneksi/remote), `S` (UI). Konfigurasi = `conf()` = `D.conf` (`people`, `areas`, `racks` override, `sched`, `primary`, `strict`, `adj`, `rev`).
- Koleksi remote: `so_cfg/main`, `so_log/{tgl}_{pic}_{device}_{i}` (array `entries`), `so_racks/{area}_{i}`, `so_hist`, `so_akun/{uid}`, `so_done` (legacy, hanya baca).
- Siklus & status: `period(s,now)` → rentang & batas; `doneIn(start,end)` → rak selesai (entri `a:"batal"` membatalkan sejak awal siklusnya); `evalPeriod` → status per PIC (`ns|ip|ok|od|none|soon`).
- Hasil: `build()` → 3 daftar baris (Stock = selisih; Item-NOL; Item-AKTUAL), kolom `HEAD`, kode rak `A1-03-A` → `A1-03A`, tanggal berupa serial Excel.
- Peran: `admin | supervisor | pic` (`identity()`); mode `strict` mewajibkan akun tertaut.

## 4. Aturan bisnis yang tidak boleh berubah (dikunci `web/tests/parity.mjs` pada mode siklus)

1. Koreksi **Stock** hanya menulis baris selisih (qty = aktual − sistem). Koreksi **Item**: file 1 menolkan item sistem (bukan item baru), file 2 menginput aktual > 0.
2. Barang di luar sistem (`x:1`) memaksa tipe **Item**.
3. Pembatalan SO mencatat entri `batal` (riwayat tidak dihapus); entri `ok` sesudahnya berlaku lagi.
4. Target = persen rak (dibulatkan ke atas) atau jumlah rak, dibatasi jumlah rak PIC; status mengikuti siklus utama.
5. PIC hanya bisa mengerjakan rak di area yang ditugaskan.

## 5. Backlog

Prioritas: P1 = memengaruhi data/penggunaan nyata · P2 = robustness/keamanan ringan · P3 = perbaikan lanjutan.

| ID | Pri | Temuan | Status |
|----|-----|--------|--------|
| B1 | P1 | Unduhan file hanya jalan lewat `R.dl` (host Claude). Di luar host, semua tombol unduh (adjustment, riwayat, cadangan) tidak menghasilkan file. | Selesai (T3, `b3b8ea2`) |
| B2 | P1 | Jika CDN SheetJS gagal dimuat (mis. Wi-Fi gudang), error generik "Terjadi kesalahan" / "File tidak bisa dibaca". | Selesai (T3, `b3b8ea2`) |
| B3 | P1 | Parsing Onhand teks: `"12,5"` → 125 (koma dibuang), `"1.234"` → 1,234. Merusak qty sistem. | Selesai (T4, `3f08ff1`) |
| B4 | P1 | `txt()` memecah field CSV berkutip yang memuat pemisah (nama item berkoma) → kolom bergeser. | Selesai (T4, `3f08ff1`) |
| B5 | P2 | `restore()`: `racks:null` menyebabkan error tak tertangani; entri tanpa field `a` dianggap pembatalan; rak tanpa `items` masuk dan merusak daftar rak. | Selesai (T5, `fb6f557`) |
| B6 | P2 | Persen progres Monitor bisa turun 1 angka (`Math.floor(A/T*100)`, mis. 29/100 → 28%). | Selesai (T5, `fb6f557`) |
| B7 | P2 | `normalize()`: role/freq bernama properti Object (`constructor`) lolos validasi; field tak dikenal ikut tersalin ke jadwal; `adj` tidak disanitasi. | Selesai (T5, `fb6f557`) |
| B8 | P1 | **PIN bukan kontrol keamanan**: SHA-256 tanpa salt untuk 4–8 digit (brute-force instan) dan hash tersimpan di dokumen konfigurasi yang bisa dibaca semua pengguna. Otorisasi sebenarnya hanya aturan DB host (pemilik/Editor); cek peran di klien. | Terdokumentasi — butuh keputusan arsitektur (bagian 8) |
| B9 | P2 | SheetJS 0.18.5 dari cdnjs tanpa SRI. Versi ini setahu saya terkena advisori publik (CVE-2023-30533 prototype pollution, CVE-2024-22363 ReDoS) — **belum diverifikasi**, jaringan sesi dibatasi. Aplikasi membaca file xlsx dari pengguna. | Todo (bagian 8) |
| B10 | P2 | `commit()` konfigurasi: baca-ubah-tulis tanpa cek `rev` → dua Admin bersamaan bisa saling menimpa (last-write-wins). | Todo |
| B11 | P2 | Jalur sinkronisasi remote (`flush`, `onRacks`, `commit` dengan db) belum teruji otomatis. | Todo |
| B12 | P3 | `<title>/<meta>/<style>/<script>` berada di dalam `<body>` (bawaan pembungkus artifact). Berfungsi di semua browser; sengaja **tidak diubah** agar tidak bentrok dengan publikasi ulang sebagai artifact. | Won't fix sekarang |
| B13 | P3 | Tidak ada CSP, CI, tes browser (e2e); semua kode satu file. | Todo |
| B14 | P3 | Performa: `doneIn` dipanggil per PIC per render + render ulang tiap 60 dtk. Aman di skala sekarang (±700 rak). | Pantau |
| B15 | P3 | UI diperiksa di Chrome 390×844 (login, hitung rak, hasil): bersih dan terbaca. Saran kecil: pemisah ribuan pada qty sistem (1.234) agar mudah dibaca. | Todo (opsional) |

Catatan hipotesis yang **tidak terbukti**: kunci `__proto__` di `racks` pada `normalize()` tidak berdampak praktis pada pencarian rak (tes lulus di kode asli). Tetap dibuang sebagai hygiene, bukan bug.

## 6. Log pekerjaan

| Task | Commit | File diubah |
|------|--------|-------------|
| T0 baseline | `1b3eddc`, `e5d25b1` | `SO_Rak_WMS.html` (tanpa perubahan), `tests/harness.js`, `tests/run.js`, `tests/characterization.test.js` |
| Audit | `d4aa552` | `docs/DEVELOPMENT_STATUS.md` |
| T3 unduhan | `b3b8ea2` | `SO_Rak_WMS.html` (`saveFile`, `browserSave`, `needXlsx`, `fileIn`, handler klik), `tests/t3_download.test.js` |
| T4 import | `3f08ff1` | `SO_Rak_WMS.html` (`txt`, `qtyNum`, `proc`), `tests/t4_import.test.js` |
| T5 robustness | `fb6f557` | `SO_Rak_WMS.html` (`restore`, `monitor`, `normalize`), `tests/t5_misc.test.js` |
| T6 e2e + dokumen | commit ini | `tests/e2e/smoke.js`, `.gitignore`, dokumen ini |

## 7. Bug terverifikasi (sebelum = kode asli, terbukti oleh tes)

| ID | Sebelum | Sesudah |
|----|---------|---------|
| B1 | `saveFile` tanpa `R.dl`: 0 file, toast "Unduh tidak tersedia" | file terunduh via Blob (juga dicek di Chrome) |
| B2 | toast "Terjadi kesalahan. Coba lagi." / "File tidak bisa dibaca." | "Library Excel belum termuat. Periksa koneksi internet…" |
| B3 | Onhand `"12,5"` → 125; `"1.234"` → 1,234 | 12,5 dan 1234 |
| B4 | `"Pipa PVC, 3 inch"` memecah baris menjadi 6 kolom (harusnya 5) | 5 kolom, nama utuh |
| B5 | `racks:null` → TypeError tak tertangani; rak `null` → TypeError; entri tanpa `a` ikut masuk riwayat | ditolak dengan pesan "File cadangan tidak valid" / difilter |
| B6 | 29 dari 100 rak tampil 28% | 29% (57 dan 58 dari 100 juga rawan; kini ikut dites) |
| B7 | role/freq `"constructor"` lolos; field `evil` tersalin ke jadwal; prototipe jadwal berubah | role → `pic`, freq dibuang, hanya field dikenal |

## 8. Pekerjaan tersisa & instruksi teknis

**Cara melanjutkan tanpa mengulang:** (1) terapkan patch di `patches/` (`git am patches/*.patch`) atau pakai file di repo ini; (2) `node tests/run.js` harus menampilkan 37 lulus; (3) ambil item Todo berikutnya: tulis tes yang gagal → perbaiki → tes lulus → satu commit → perbarui dokumen ini.

- **B8 PIN/otorisasi (butuh keputusan pemilik).** Pilihan: (a) tetap di host Claude, andalkan aturan DB host, dan ganti istilah "PIN" di UI menjadi pengunci nama (bukan keamanan); (b) keamanan sungguhan → backend dengan autentikasi dan otorisasi di server. Langkah (b): pindahkan verifikasi `doLogin`/`hashPin` ke server, hapus field `pin` dari `so_cfg/main`, validasi peran di server untuk `commit`, `flush`, `uploadArea`.
- **B9 SheetJS.** Ganti `<script src>` (baris 5) ke versi ≥ 0.20.2 yang di-pin, dengan `integrity` + `crossorigin="anonymous"` (hash dihitung dari file hasil unduhan; butuh jaringan), atau simpan lokal di repo. Verifikasi advisori dulu. Buat fixture `.xlsx` asli untuk tes `fileIn`; harness sekarang tidak menguji isi xlsx.
- **B10 konkurensi konfigurasi.** Di `commit()`, setelah `R.db.doc("so_cfg/main").get()`, tolak jika `base.rev` ≠ rev yang dilihat Admin saat membuka form (atau pakai transaksi bila API host punya). Tes: dua `commit` bersamaan.
- **B11 sinkronisasi.** Buat mock `window.claude.use("db"|"user")` di `tests/harness.js` (doc/collection/onSnapshot) lalu uji `flush`, `onRacks`, `uploadArea`, `commit`. Risiko utama: penyatuan entri per hari-per-PIC dan rekonstruksi rak per `upd`.
- **B13.** CI (`node tests/run.js` di GitHub Actions), CSP (inline script saat ini → butuh `unsafe-inline` atau pecah ke file JS), modularisasi bertahap ke `src/`.

## 9. Keterbatasan verifikasi

- API host `window.claude` (db/user/downloads) tidak tersedia di sandbox: sinkronisasi remote, penautan akun, dan unduhan lewat host **tidak teruji**.
- Smoke e2e dijalankan sekali di Chrome headless Linux (390×844). CDN SheetJS di-stub: alur dan mekanisme unduh teruji, isi file xlsx **tidak**. Belum dicoba di iOS Safari / Android WebView (unduhan lewat anchor `download` di iOS lama tidak dijamin).
- Repo GitHub tidak bisa di-push dari sesi ini (akses baca saja). Hasil diserahkan sebagai file dan patch.

## Performa (lihat docs/PERFORMANCE.md)
Cache turunan, save digabung, daftar virtual, debounce, code splitting, SheetJS lazy, retry/offline, ErrorBoundary, Service Worker. Tes: `npm run test:ui`, `npm run test:perf`, `npm run bench`.

## Deploy Vercel + Supabase
Lihat docs/DEPLOY_VERCEL_SUPABASE.md. Koneksi dibuat dari env saat build (`web/scripts/gen-config.mjs`); di Vercel data SO masih lokal per perangkat (hanya master item dari Supabase).

## Putaran SO (sejak 2026-11-29)

**Aturan bawaan:** rak yang sudah di-SO tetap tersembunyi dari daftar SO (lintas hari, minggu, dan import ulang) sampai Admin memulai putaran baru.

- Admin: Pengaturan → Area & Rak → **Putaran baru** (per area) atau **Mulai putaran baru (semua area)**. Riwayat tidak dihapus.
- Perilaku lama (ulang otomatis tiap siklus utama): Pengaturan → Deadline → "Rak yang sudah SO muncul lagi".
- Data: `conf.areas[].resets` (waktu mulai putaran, maks. 100) dan `conf.reopen` (`"cycle"` atau tidak diisi). Fungsi: `roundStart`, `closedIn`, `curDone` di `web/src/domain/derive.ts`.
- Deadline: target dibatasi jumlah rak yang masih terbuka pada awal periode; capaian tetap dihitung dari pekerjaan dalam periode. KPI Dashboard dan tab Hasil tetap per siklus.
- Pembaruan dari versi sebelumnya: semua rak yang pernah di-SO dan belum dibatalkan dianggap sudah selesai. Tekan "Mulai putaran baru" bila ingin membukanya.
- Mode lokal (termasuk Vercel): putaran baru hanya berlaku di perangkat tempat tombol ditekan.
- Batasan mode host: daftar tertutup dibangun dari riwayat yang dimuat (`so_log` maks. 1.000 dokumen; salinan lokal terkirim dibuang setelah 120 hari). Putaran yang lebih panjang dari itu dapat membuka kembali rak lama.
- Perangkat dengan versi aplikasi lama yang menyimpan pengaturan akan membuang `resets`/`reopen`; perbarui semua perangkat.
